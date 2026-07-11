window.VRRemotePlayers = (function () {
  var players = {};

  function makeMarker(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs).forEach(function (key) {
      el.setAttribute(key, attrs[key]);
    });
    el.setAttribute('visible', 'false');
    return el;
  }

  function ensurePlayer(clientId) {
    if (players[clientId]) return players[clientId];

    var container = document.getElementById('remote-players');
    var head = makeMarker('a-sphere', { radius: '0.12', color: '#44aaff' });
    var left = makeMarker('a-box', { width: '0.06', height: '0.06', depth: '0.06', color: '#ff4444' });
    var right = makeMarker('a-box', { width: '0.06', height: '0.06', depth: '0.06', color: '#44ff44' });

    container.appendChild(head);
    container.appendChild(left);
    container.appendChild(right);

    players[clientId] = { head: head, left: left, right: right };
    return players[clientId];
  }

  function applyPose(el, pose) {
    if (!pose) {
      el.setAttribute('visible', 'false');
      return;
    }
    el.setAttribute('visible', 'true');
    el.object3D.position.set(pose.pos.x, pose.pos.y, pose.pos.z);
    el.object3D.quaternion.set(pose.quat.x, pose.quat.y, pose.quat.z, pose.quat.w);
  }

  function updatePlayer(clientId, data) {
    var player = ensurePlayer(clientId);
    applyPose(player.head, data.head);
    applyPose(player.left, data.hands && data.hands.left);
    applyPose(player.right, data.hands && data.hands.right);
  }

  function removePlayer(clientId) {
    var player = players[clientId];
    if (!player) return;
    player.head.remove();
    player.left.remove();
    player.right.remove();
    delete players[clientId];
  }

  return {
    updatePlayer: updatePlayer,
    removePlayer: removePlayer
  };
})();
