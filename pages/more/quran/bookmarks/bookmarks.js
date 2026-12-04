/* pages/more/quran/bookmarks/bookmarks.js — كارت "علامات التوقف" في الواجهة الرئيسية */
// ===== كارت "علامات التوقف" في الواجهة الرئيسية =====
    function renderQuranBookmarksHomeCard() {
        const emptyBox = document.getElementById('quranBookmarksHomeEmpty');
        const content = document.getElementById('quranBookmarksHomeContent');
        if (!emptyBox || !content) return;
        if (!quranBookmarks.length) {
            emptyBox.style.display = 'block';
            content.style.display = 'none';
            return;
        }
        emptyBox.style.display = 'none';
        content.style.display = 'block';
        const latest = [...quranBookmarks].sort((a, b) => b.addedAt - a.addedAt)[0];
        document.getElementById('quranBookmarksHomeDate').textContent = latest.addedAt ? `آخر علامة بتاريخ ${quranFormatDateShortAr(latest.addedAt)}` : '';
        document.getElementById('quranBookmarksHomeText').textContent = '⏳ جاري التحميل...';
        document.getElementById('quranBookmarksHomeRef').textContent = `${latest.surahName || quranGetSurahName(latest.surah)} (${latest.ayah})`;
        quranFetchAyahText(latest.surah, latest.ayah).then(data => {
            document.getElementById('quranBookmarksHomeText').textContent = data.text;
        }).catch(() => {
            document.getElementById('quranBookmarksHomeText').textContent = '—';
        });
    }

    function quranContinueReading() {
        if (!quranLastRead) return;
        const t = (typeof rpContTarget === 'function') ? rpContTarget() : null;
        if (t) openSurah(t.s, t.a, false); else openSurah(quranLastRead.surah, quranLastRead.ayahNumberInSurah, false);
    }

    function quranGoToLatestBookmark() {
        if (!quranBookmarks.length) return;
        const latest = [...quranBookmarks].sort((a, b) => b.addedAt - a.addedAt)[0];
        openSurah(latest.surah, latest.ayah, false);
    }

    