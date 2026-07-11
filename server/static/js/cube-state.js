window.VRCube = (function () {
  var localHoldPointId = null;
  var targetQuaternion = new THREE.Quaternion();
  var haveInitialOrientation = false;

  function isHoldingAny() {
    return localHoldPointId !== null;
  }

  function setLocalHold(pointId) {
    localHoldPointId = pointId;
  }

  function clearLocalHold(pointId) {
    if (localHoldPointId === pointId) {
      localHoldPointId = null;
    }
  }

  function setOrientation(quatData, snap) {
    targetQuaternion.set(quatData.x, quatData.y, quatData.z, quatData.w);
    var cubeEl = document.getElementById('cube');
    if (!cubeEl) return;
    if (snap || !haveInitialOrientation) {
      cubeEl.object3D.quaternion.copy(targetQuaternion);
      haveInitialOrientation = true;
    }
  }

  function updateGrabHighlights(grabs) {
    for (var i = 0; i < 8; i++) {
      var marker = document.querySelector('[data-point-id="' + i + '"]');
      if (!marker) continue;
      var visible = marker.firstElementChild;
      if (!visible) continue;
      var holder = grabs[String(i)];
      visible.setAttribute('color', holder ? '#ff6600' : '#ffff00');
    }
  }

  function tick() {
    var cubeEl = document.getElementById('cube');
    if (!cubeEl) return;
    cubeEl.object3D.quaternion.slerp(targetQuaternion, 0.25);
  }

  return {
    isHoldingAny: isHoldingAny,
    setLocalHold: setLocalHold,
    clearLocalHold: clearLocalHold,
    setOrientation: setOrientation,
    updateGrabHighlights: updateGrabHighlights,
    tick: tick
  };
})();

AFRAME.registerComponent('cube-orientation-driver', {
  tick: function () {
    window.VRCube.tick();
  }
});
