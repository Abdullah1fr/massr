
/* سجل الأقسام: أي ملف منفصل (social.js، ملف التحكم، ملف الاختبارات...) بينده registerAppTile عشان يضيف زرّه في «المزيد».
   لو الملف اتشال من المشروع، الزر مابيتضافش ومفيش حاجة في الـ index بتتكسر. */
window.registerAppTile = function (o) {
  try {
    var host = document.getElementById('appModuleTiles'); if (!host || !o || !o.id || document.getElementById(o.id)) return;
    var d = document.createElement('div'); d.className = 'more-feature-tile'; d.id = o.id; d.style.position = 'relative';
    d.onclick = function () { try { o.onClick && o.onClick(); } catch (e) { } };
    d.innerHTML = '<div class="more-feature-icon">' + (o.icon || '') + '</div><div class="more-feature-label">' + (o.label || '') + '</div>' +
      (o.badgeId ? '<span id="' + o.badgeId + '" style="display:none;position:absolute;top:8%;right:14%;min-width:18px;height:18px;border-radius:99px;background:#e74c3c;color:#fff;font-size:.62rem;font-weight:800;place-items:center;padding:0 5px;"></span>' : '');
    host.appendChild(d);
  } catch (e) { }
};
