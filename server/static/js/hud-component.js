AFRAME.registerComponent('hud-display', {
  init: function () {
    var bg = document.createElement('a-plane');
    bg.setAttribute('width', '0.55');
    bg.setAttribute('height', '0.16');
    bg.setAttribute('color', '#000000');
    bg.setAttribute('position', '0 0 -0.01');
    this.el.appendChild(bg);

    var text = document.createElement('a-text');
    text.setAttribute('color', '#00ff00');
    text.setAttribute('align', 'center');
    text.setAttribute('width', '1.1');
    text.setAttribute('font', 'monoid');
    text.setAttribute('value', 'X: 0  Y: 0  Z: 0');
    this.el.appendChild(text);

    this.textEl = text;
    this.quat = new THREE.Quaternion();
    this.euler = new THREE.Euler();
  },

  tick: function () {
    var cubeEl = document.getElementById('cube');
    if (!cubeEl) return;

    this.quat.copy(cubeEl.object3D.quaternion);
    this.euler.setFromQuaternion(this.quat, 'XYZ');

    var x = Math.round(THREE.MathUtils.radToDeg(this.euler.x));
    var y = Math.round(THREE.MathUtils.radToDeg(this.euler.y));
    var z = Math.round(THREE.MathUtils.radToDeg(this.euler.z));

    this.textEl.setAttribute('value', 'X: ' + x + '  Y: ' + y + '  Z: ' + z);
  }
});
