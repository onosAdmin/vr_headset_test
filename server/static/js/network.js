window.VRNetwork = (function () {
  var socket = null;

  function init() {
    socket = io();

    socket.on('init_state', function (data) {
      window.VRCube.setOrientation(data.orientation, true);
      window.VRCube.updateGrabHighlights(data.grabs);
    });

    socket.on('orientation', function (data) {
      window.VRCube.setOrientation(data.orientation, false);
    });

    socket.on('grab_state', function (data) {
      window.VRCube.updateGrabHighlights(data.grabs);
    });

    socket.on('pose', function (data) {
      window.VRRemotePlayers.updatePlayer(data.clientId, data);
    });

    socket.on('player_left', function (data) {
      window.VRRemotePlayers.removePlayer(data.clientId);
    });
  }

  function sendGrab(pointId) {
    if (socket) socket.emit('grab', { pointId: pointId });
  }

  function sendRelease(pointId) {
    if (socket) socket.emit('release', { pointId: pointId });
  }

  function sendRotateDelta(pointId, quat) {
    if (!socket) return;
    socket.emit('rotate_delta', {
      pointId: pointId,
      delta: { x: quat.x, y: quat.y, z: quat.z, w: quat.w }
    });
  }

  function sendPose(payload) {
    if (socket && socket.connected) socket.emit('pose', payload);
  }

  return {
    init: init,
    sendGrab: sendGrab,
    sendRelease: sendRelease,
    sendRotateDelta: sendRotateDelta,
    sendPose: sendPose
  };
})();

document.addEventListener('DOMContentLoaded', function () {
  var sceneEl = document.querySelector('a-scene');
  if (sceneEl.hasLoaded) {
    window.VRNetwork.init();
  } else {
    sceneEl.addEventListener('loaded', function () {
      window.VRNetwork.init();
    });
  }
});
