// Hides opaque background entities (sky, floor) while an immersive-ar
// passthrough session is active, so the real world is visible through the
// visor. In a regular immersive-vr session they stay visible as before.
AFRAME.registerComponent('ar-toggle', {
  init: function () {
    this.hideForAR = this.hideForAR.bind(this);
    this.restoreForVR = this.restoreForVR.bind(this);
    this.el.sceneEl.addEventListener('enter-vr', this.hideForAR);
    this.el.sceneEl.addEventListener('exit-vr', this.restoreForVR);
  },

  hideForAR: function () {
    if (!this.el.sceneEl.is('ar-mode')) return;
    document.querySelectorAll('.ar-hide').forEach(function (el) {
      el.setAttribute('visible', false);
    });
  },

  restoreForVR: function () {
    document.querySelectorAll('.ar-hide').forEach(function (el) {
      el.setAttribute('visible', true);
    });
  }
});
