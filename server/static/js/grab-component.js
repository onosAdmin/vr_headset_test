AFRAME.registerComponent('grabber', {
  schema: {
    sensitivity: { default: 3.0 },
    deadzoneDegrees: { default: 0.02 },
    // The desktop gaze/mouse cursor is a child of the camera, so its world
    // position tracks the headset's own tracked pose. If it were allowed to
    // grab in VR, ordinary head movement (which always includes some real
    // positional drift, not pure rotation) would read as "hand movement" and
    // rotate the cube on its own. Flagging it desktop-only disables it the
    // moment a VR session starts, leaving only the real hand controllers.
    desktopOnly: { default: false }
  },

  init: function () {
    this.intersectedEl = null;
    this.held = null;
    this.cubeCenter = new THREE.Vector3();
    this.handPos = new THREE.Vector3();
    this.currDir = new THREE.Vector3();
    this.axis = new THREE.Vector3();

    this.onIntersect = this.onIntersect.bind(this);
    this.onIntersectClear = this.onIntersectClear.bind(this);
    this.onGrabStart = this.onGrabStart.bind(this);
    this.onGrabEnd = this.onGrabEnd.bind(this);
    this.onEnterVR = this.onEnterVR.bind(this);
    this.onExitVR = this.onExitVR.bind(this);

    this.el.addEventListener('raycaster-intersection', this.onIntersect);
    this.el.addEventListener('raycaster-intersection-cleared', this.onIntersectClear);
    this.el.addEventListener('mousedown', this.onGrabStart);
    this.el.addEventListener('mouseup', this.onGrabEnd);
    this.el.addEventListener('triggerdown', this.onGrabStart);
    this.el.addEventListener('triggerup', this.onGrabEnd);

    if (this.data.desktopOnly) {
      this.el.sceneEl.addEventListener('enter-vr', this.onEnterVR);
      this.el.sceneEl.addEventListener('exit-vr', this.onExitVR);
    }
  },

  remove: function () {
    this.el.removeEventListener('raycaster-intersection', this.onIntersect);
    this.el.removeEventListener('raycaster-intersection-cleared', this.onIntersectClear);
    this.el.removeEventListener('mousedown', this.onGrabStart);
    this.el.removeEventListener('mouseup', this.onGrabEnd);
    this.el.removeEventListener('triggerdown', this.onGrabStart);
    this.el.removeEventListener('triggerup', this.onGrabEnd);
    this.el.sceneEl.removeEventListener('enter-vr', this.onEnterVR);
    this.el.sceneEl.removeEventListener('exit-vr', this.onExitVR);
  },

  onEnterVR: function () {
    this.onGrabEnd();
    this.el.setAttribute('visible', false);
  },

  onExitVR: function () {
    this.el.setAttribute('visible', true);
  },

  onIntersect: function (evt) {
    var els = evt.detail.els || [];
    var match = null;
    for (var i = 0; i < els.length; i++) {
      if (els[i].classList.contains('grabbable')) {
        match = els[i];
        break;
      }
    }
    this.intersectedEl = match;
  },

  onIntersectClear: function () {
    this.intersectedEl = null;
  },

  onGrabStart: function () {
    if (this.data.desktopOnly && this.el.sceneEl.is('vr-mode')) return;
    if (this.held || !this.intersectedEl || window.VRCube.isHoldingAny()) return;

    var pointId = parseInt(this.intersectedEl.dataset.pointId, 10);
    var cubeEl = document.getElementById('cube');
    if (!cubeEl) return;

    cubeEl.object3D.getWorldPosition(this.cubeCenter);
    // Anchor to the hand's own direction from the cube center, not the
    // vertex marker's — the hand is never exactly at the vertex's position
    // when grabbing (it's just somewhere inside the larger hit-target), so
    // using the vertex here would produce a rotation "snap" on the very next
    // frame purely from that mismatch, even with zero hand movement.
    var handPos = new THREE.Vector3();
    this.el.object3D.getWorldPosition(handPos);
    var prevDir = handPos.sub(this.cubeCenter).normalize();

    this.held = { pointId: pointId, prevDir: prevDir };
    window.VRCube.setLocalHold(pointId);
    window.VRNetwork.sendGrab(pointId);
  },

  onGrabEnd: function () {
    if (!this.held) return;
    var pointId = this.held.pointId;
    this.held = null;
    window.VRCube.clearLocalHold(pointId);
    window.VRNetwork.sendRelease(pointId);
  },

  tick: function () {
    if (!this.held) return;

    var cubeEl = document.getElementById('cube');
    if (!cubeEl) return;

    cubeEl.object3D.getWorldPosition(this.cubeCenter);
    this.el.object3D.getWorldPosition(this.handPos);
    this.currDir.copy(this.handPos).sub(this.cubeCenter);

    if (this.currDir.lengthSq() < 1e-10) return;
    this.currDir.normalize();

    var prevDir = this.held.prevDir;
    this.axis.crossVectors(prevDir, this.currDir);
    var axisLen = this.axis.length();
    var dot = THREE.MathUtils.clamp(prevDir.dot(this.currDir), -1, 1);
    var angle = Math.acos(dot);

    this.held.prevDir = this.currDir.clone();

    var EPS = 1e-6;
    if (axisLen < EPS || angle < EPS) return;

    // Controller tracking noise (sub-millimeter hand jitter) still produces a
    // measurable arcball angle above the degeneracy epsilon, and sensitivity
    // amplification below would turn that noise into visible drift while the
    // hand is meant to be still. Filter it out before amplifying.
    var deadzoneRad = THREE.MathUtils.degToRad(this.data.deadzoneDegrees);
    if (angle < deadzoneRad) return;

    // Amplify the raw arcball angle so a small controller movement produces a
    // larger cube rotation, independent of how far the hand physically is
    // from the cube center. Clamped to avoid a single noisy frame overshooting
    // into a near-full-turn jump.
    angle = Math.min(angle * this.data.sensitivity, Math.PI * 0.9);

    this.axis.normalize();
    var delta = new THREE.Quaternion().setFromAxisAngle(this.axis, angle);
    window.VRNetwork.sendRotateDelta(this.held.pointId, delta);
  }
});
