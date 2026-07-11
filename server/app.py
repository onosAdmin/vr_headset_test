import eventlet

eventlet.monkey_patch()

import math
import os
import threading

from flask import Flask, request
from flask_socketio import SocketIO

app = Flask(__name__, static_folder="static", static_url_path="")
socketio = SocketIO(app, async_mode="eventlet", cors_allowed_origins="*")

TICK_RATE_HZ = 20
TICK_INTERVAL = 1.0 / TICK_RATE_HZ
DEGENERACY_EPSILON = 1e-6

state_lock = threading.Lock()
orientation = {"x": 0.0, "y": 0.0, "z": 0.0, "w": 1.0}
grabs = {point_id: None for point_id in range(8)}
pending_deltas_by_point = {}
connected_clients = set()


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def is_valid_vec3(vec):
    return (
        isinstance(vec, dict)
        and all(key in vec for key in ("x", "y", "z"))
        and all(is_number(vec[key]) for key in ("x", "y", "z"))
    )


def is_valid_quat(quat):
    return (
        isinstance(quat, dict)
        and all(key in quat for key in ("x", "y", "z", "w"))
        and all(is_number(quat[key]) for key in ("x", "y", "z", "w"))
    )


def is_valid_pose_side(side):
    if side is None:
        return True
    return (
        isinstance(side, dict)
        and is_valid_vec3(side.get("pos"))
        and is_valid_quat(side.get("quat"))
    )


def is_valid_pose(data):
    if not isinstance(data, dict):
        return False
    head = data.get("head")
    hands = data.get("hands")
    if not (isinstance(head, dict) and is_valid_vec3(head.get("pos")) and is_valid_quat(head.get("quat"))):
        return False
    if not isinstance(hands, dict) or "left" not in hands or "right" not in hands:
        return False
    return is_valid_pose_side(hands.get("left")) and is_valid_pose_side(hands.get("right"))


def is_valid_point_id(point_id):
    return isinstance(point_id, int) and not isinstance(point_id, bool) and point_id in grabs


def grabs_snapshot():
    return {str(point_id): holder for point_id, holder in grabs.items()}


def quat_multiply(a, b):
    return {
        "w": a["w"] * b["w"] - a["x"] * b["x"] - a["y"] * b["y"] - a["z"] * b["z"],
        "x": a["w"] * b["x"] + a["x"] * b["w"] + a["y"] * b["z"] - a["z"] * b["y"],
        "y": a["w"] * b["y"] - a["x"] * b["z"] + a["y"] * b["w"] + a["z"] * b["x"],
        "z": a["w"] * b["z"] + a["x"] * b["y"] - a["y"] * b["x"] + a["z"] * b["w"],
    }


def normalize_quat(q):
    norm = math.sqrt(q["x"] ** 2 + q["y"] ** 2 + q["z"] ** 2 + q["w"] ** 2)
    if norm < 1e-9:
        return {"x": 0.0, "y": 0.0, "z": 0.0, "w": 1.0}
    return {key: value / norm for key, value in q.items()}


def sum_then_normalize(deltas):
    sx = sy = sz = sw = 0.0
    for delta in deltas:
        sx += delta["x"]
        sy += delta["y"]
        sz += delta["z"]
        sw += delta["w"]

    axis_magnitude = math.sqrt(sx * sx + sy * sy + sz * sz)
    if axis_magnitude < DEGENERACY_EPSILON:
        return None

    norm = math.sqrt(sx * sx + sy * sy + sz * sz + sw * sw)
    if norm < DEGENERACY_EPSILON:
        return None

    return {"x": sx / norm, "y": sy / norm, "z": sz / norm, "w": sw / norm}


@app.route("/")
def index():
    return app.send_static_file("index.html")


@socketio.on("connect")
def handle_connect():
    client_id = request.sid
    with state_lock:
        connected_clients.add(client_id)
        state = {"orientation": dict(orientation), "grabs": grabs_snapshot()}
    print(f"[connect] {client_id} joined ({len(connected_clients)} connected)")
    socketio.emit("init_state", state, to=client_id)


@socketio.on("disconnect")
def handle_disconnect():
    client_id = request.sid
    with state_lock:
        connected_clients.discard(client_id)
        released = False
        for point_id, holder in grabs.items():
            if holder == client_id:
                grabs[point_id] = None
                released = True
        snapshot = grabs_snapshot()
    print(f"[disconnect] {client_id} left ({len(connected_clients)} connected)")
    if released:
        socketio.emit("grab_state", {"grabs": snapshot})
    socketio.emit("player_left", {"clientId": client_id})


@socketio.on("grab")
def handle_grab(data):
    if not isinstance(data, dict):
        return
    point_id = data.get("pointId")
    if not is_valid_point_id(point_id):
        return

    client_id = request.sid
    with state_lock:
        if any(holder == client_id for holder in grabs.values()):
            return
        if grabs[point_id] is not None:
            return
        grabs[point_id] = client_id
        snapshot = grabs_snapshot()
    socketio.emit("grab_state", {"grabs": snapshot})


@socketio.on("release")
def handle_release(data):
    if not isinstance(data, dict):
        return
    point_id = data.get("pointId")
    if not is_valid_point_id(point_id):
        return

    client_id = request.sid
    with state_lock:
        if grabs[point_id] != client_id:
            return
        grabs[point_id] = None
        snapshot = grabs_snapshot()
    socketio.emit("grab_state", {"grabs": snapshot})


@socketio.on("rotate_delta")
def handle_rotate_delta(data):
    if not isinstance(data, dict):
        return
    point_id = data.get("pointId")
    delta = data.get("delta")
    if not is_valid_point_id(point_id) or not is_valid_quat(delta):
        return

    client_id = request.sid
    incoming = {key: float(delta[key]) for key in ("x", "y", "z", "w")}
    with state_lock:
        if grabs[point_id] != client_id:
            return
        # A single grabber's controller emits many deltas per server tick (client
        # frame rate » tick rate), so consecutive same-grabber deltas must be
        # composed (multiplied) here to preserve the full motion. sum-then-normalize
        # is reserved for combining *different* simultaneous grabbers in broadcast_loop.
        existing = pending_deltas_by_point.get(point_id)
        pending_deltas_by_point[point_id] = (
            incoming if existing is None else normalize_quat(quat_multiply(incoming, existing))
        )


@socketio.on("pose")
def handle_pose(data):
    if not is_valid_pose(data):
        return
    client_id = request.sid
    payload = dict(data)
    payload["clientId"] = client_id
    socketio.emit("pose", payload, skip_sid=client_id)


def broadcast_loop():
    global orientation
    while True:
        socketio.sleep(TICK_INTERVAL)
        with state_lock:
            per_grabber_deltas = list(pending_deltas_by_point.values())
            pending_deltas_by_point.clear()
            if per_grabber_deltas:
                combined = sum_then_normalize(per_grabber_deltas)
                if combined is not None:
                    orientation = normalize_quat(quat_multiply(combined, orientation))
            current_orientation = dict(orientation)
        socketio.emit("orientation", {"orientation": current_orientation})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    cert = os.environ.get("SSL_CERT")
    key = os.environ.get("SSL_KEY")
    ssl_kwargs = {"certfile": cert, "keyfile": key} if cert and key else {}
    socketio.start_background_task(broadcast_loop)
    socketio.run(app, host="0.0.0.0", port=port, **ssl_kwargs)
