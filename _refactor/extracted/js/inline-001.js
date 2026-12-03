/* كشف نوع الجهاز مرة واحدة: APK=تليفون دايمًا، ويندوز/ماك/لينكس=كمبيوتر مهما صغّرت النافذة، غير كده تليفون. ?device=desktop|mobile للتجربة */
(function(){var d=document.documentElement,u=navigator.userAgent||'',q=(location.search.match(/[?&]device=(desktop|mobile)/)||[])[1];
var apk=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())||/;\s*wv\)/.test(u)||(document.referrer||'').indexOf('android-app://')===0;
var desk=/Windows NT|Macintosh|X11|CrOS/.test(u)&&!/Android|iPhone|iPod/.test(u);
var k=q||(apk?'mobile':(desk?'desktop':'mobile'));
d.classList.add(k==='desktop'?'dev-desktop':'dev-mobile');
window.__isDesk=function(){return d.classList.contains('dev-desktop')};})();