AFRAME.registerComponent('thumbstick-locomotion', {
  schema: {
    speed: { default: 1.5 }, // meters per second at full stick deflection
    turnSpeed: { default: 90 }, // degrees per second at full stick deflection
    deadzone: { default: 0.15 }
  },

  init: function () {
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.moveVector = new THREE.Vector3();
    this.worldUp = new THREE.Vector3(0, 1, 0);
  },

  applyDeadzone: function (value) {
    var dz = this.data.deadzone;
    if (Math.abs(value) < dz) return 0;
    var sign = value > 0 ? 1 : -1;
    return sign * (Math.abs(value) - dz) / (1 - dz);
  },

  getStickAxes: function (gamepad) {
    // WebXR "xr-standard" gamepad mapping puts the thumbstick at axes[2]/[3];
    // fall back to axes[0]/[1] for controllers that only expose a 2-axis input there.
    if (!gamepad || !gamepad.axes) return null;
    if (gamepad.axes.length >= 4) return { x: gamepad.axes[2], y: gamepad.axes[3] };
    if (gamepad.axes.length >= 2) return { x: gamepad.axes[0], y: gamepad.axes[1] };
    return null;
  },

  tick: function (time, delta) {
    var renderer = this.el.sceneEl.renderer;
    var session = renderer && renderer.xr && renderer.xr.getSession && renderer.xr.getSession();
    if (!session) return;

    var headEl = document.getElementById('head');
    if (!headEl) return;

    var moveX = 0;
    var moveY = 0;
    var turn = 0;

    var sources = session.inputSources;
    for (var i = 0; i < sources.length; i++) {
      var source = sources[i];
      var axes = this.getStickAxes(source.gamepad);
      if (!axes) continue;

      if (source.handedness === 'left') {
        moveX = -this.applyDeadzone(axes.x);
        moveY = -this.applyDeadzone(axes.y);
      } else if (source.handedness === 'right') {
        turn = this.applyDeadzone(axes.x);
      }
    }

    var dt = delta / 1000;

    if (moveX !== 0 || moveY !== 0) {
      headEl.object3D.getWorldDirection(this.forward);
      this.forward.y = 0;
      if (this.forward.lengthSq() > 1e-6) {
        this.forward.normalize();
        this.right.crossVectors(this.forward, this.worldUp).normalize();

        this.moveVector.set(0, 0, 0);
        this.moveVector.addScaledVector(this.right, moveX);
        this.moveVector.addScaledVector(this.forward, -moveY);

        var vecLen = this.moveVector.length();
        if (vecLen > 1e-6) {
          var inputMagnitude = Math.min(1, Math.sqrt(moveX * moveX + moveY * moveY));
          this.moveVector.multiplyScalar((inputMagnitude / vecLen) * this.data.speed * dt);
          this.el.object3D.position.add(this.moveVector);
        }
      }
    }

    if (turn !== 0) {
      var turnRad = THREE.MathUtils.degToRad(this.data.turnSpeed) * dt * turn;
      this.el.object3D.rotation.y -= turnRad;
    }
  }
});
