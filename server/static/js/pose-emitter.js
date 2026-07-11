function vrVec3ToObj(v) {
  return { x: v.x, y: v.y, z: v.z };
}

function vrQuatToObj(q) {
  return { x: q.x, y: q.y, z: q.z, w: q.w };
}

AFRAME.registerComponent('pose-emitter', {
  schema: { interval: { default: 80 } },

  init: function () {
    this.lastSent = 0;
    this.headPos = new THREE.Vector3();
    this.headQuat = new THREE.Quaternion();
    this.leftPos = new THREE.Vector3();
    this.leftQuat = new THREE.Quaternion();
    this.rightPos = new THREE.Vector3();
    this.rightQuat = new THREE.Quaternion();
  },

  tick: function (time) {
    if (time - this.lastSent < this.data.interval) return;
    this.lastSent = time;

    var headEl = document.getElementById('head');
    var leftHandEl = document.getElementById('leftHand');
    var rightHandEl = document.getElementById('rightHand');
    if (!headEl) return;

    headEl.object3D.getWorldPosition(this.headPos);
    headEl.object3D.getWorldQuaternion(this.headQuat);

    var hands = { left: null, right: null };

    if (leftHandEl && leftHandEl.getAttribute('visible') !== false) {
      leftHandEl.object3D.getWorldPosition(this.leftPos);
      leftHandEl.object3D.getWorldQuaternion(this.leftQuat);
      hands.left = { pos: vrVec3ToObj(this.leftPos), quat: vrQuatToObj(this.leftQuat) };
    }

    if (rightHandEl && rightHandEl.getAttribute('visible') !== false) {
      rightHandEl.object3D.getWorldPosition(this.rightPos);
      rightHandEl.object3D.getWorldQuaternion(this.rightQuat);
      hands.right = { pos: vrVec3ToObj(this.rightPos), quat: vrQuatToObj(this.rightQuat) };
    }

    window.VRNetwork.sendPose({
      head: { pos: vrVec3ToObj(this.headPos), quat: vrQuatToObj(this.headQuat) },
      hands: hands
    });
  }
});
