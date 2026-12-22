import test from 'node:test';
import assert from 'node:assert/strict';
import { getLanguageMeta, getTranslations, SUPPORTED_LANGUAGES, TRANSLATIONS } from './i18n';

test('SUPPORTED_LANGUAGES provides exactly the top 20 world languages with unique codes', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 20);
  const codes = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
  assert.equal(codes.size, 20);
});

test('every supported language has a complete non-empty translation dictionary', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    const dict = TRANSLATIONS[lang.code];
    assert.ok(dict, `Missing dictionary for ${lang.code}`);
    assert.ok(dict.navDownloads.length > 0);
    assert.ok(dict.navLinkGrabber.length > 0);
    assert.ok(dict.navHosters.length > 0);
    assert.ok(dict.lgAnalyzeBtn.length > 0);
  }
});

test('RTL languages Arabic and Urdu set dir=rtl while LTR languages set dir=ltr', () => {
  assert.equal(getLanguageMeta('ar').dir, 'rtl');
  assert.equal(getLanguageMeta('ur').dir, 'rtl');
  assert.equal(getLanguageMeta('fr').dir, 'ltr');
  assert.equal(getLanguageMeta('ja').dir, 'ltr');
  assert.equal(getTranslations('ja').navDownloads, 'ダウンロード');
  assert.equal(getTranslations('ar').navDownloads, 'التنزيلات');
});
