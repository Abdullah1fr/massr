
        (function () {
            try { var l = localStorage; if (!(l.getItem('app_onb_done') || l.getItem('app_data_owner'))) document.documentElement.classList.add('onb-new'); } catch (e) { }
            window.__onbCoverOff = function () { var c = document.getElementById('onbCover'); if (c) c.remove(); };
            /* __onbWait: «شاشة البداية لسه شغّالة أو لسه ما اتحمّلتش؟». بتتعرّف من أول لحظة، فنتيجة redirect جوجل (اللي ممكن توصل قبل ما onboarding.js يتحمّل)
               ما تعدّيش على شاشة التسجيل. لو الملف فشل أو عدّت 15 ثانية من غير ما يتحمّل بترجع false والتطبيق يكمّل عادي. */
            window.__onbWait = function () {
                try { if (typeof window.__onbPending === 'function') return !!window.__onbPending(); } catch (e) { }
                return !(window.__onbLoadFailed || window.__onbOff);
            };
            setTimeout(function () { window.__onbOff = true; window.__onbCoverOff(); }, 15000);
        })();
    