import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Download,
  FileArchive,
  Filter,
  GitMerge,
  Layers,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatBytes } from '../core/downloadEngine';
import {
  ACCEPTED_CONTAINER_EXTENSIONS,
  parseJDownloaderContainer,
  SAMPLE_CRAWLJOB_CONTENT,
  SAMPLE_META4_CONTENT,
  type ParsedJdContainer,
} from '../core/jdContainers';
import { SAMPLE_LINK_BATCHES } from '../core/seedData';
import type { TranslationDictionary } from '../core/i18n';
import type { LinkAnalysisReport, StagedPackage } from '../core/types';

interface LinkGrabberViewProps {
  t: TranslationDictionary;
  rawInput: string;
  onChangeRawInput: (val: string) => void;
  report: LinkAnalysisReport | null;
  onAnalyze: (input: string) => { ok: boolean; error?: string };
  onClearStaged: () => void;
  onTogglePackageSelected: (pkgId: string) => void;
  onToggleItemSelected: (pkgId: string, itemId: string) => void;
  onTogglePackageExpanded: (pkgId: string) => void;
  onRenamePackage: (pkgId: string, name: string) => void;
  onRestoreIgnored: (itemId: string) => void;
  onSendToDownloads: (startImmediately: boolean) => void;
}

export const LinkGrabberView: React.FC<LinkGrabberViewProps> = ({
  t,
  rawInput,
  onChangeRawInput,
  report,
  onAnalyze,
  onClearStaged,
  onTogglePackageSelected,
  onToggleItemSelected,
  onTogglePackageExpanded,
  onRenamePackage,
  onRestoreIgnored,
  onSendToDownloads,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clipboardFeedback, setClipboardFeedback] = useState<string | null>(null);
  const [containerInfo, setContainerInfo] = useState<ParsedJdContainer | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAnalyzeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContainerInfo(null);
    const res = onAnalyze(rawInput);
    if (!res.ok) {
      setErrorMsg(res.error ?? t.lgNoUrlError);
    } else {
      setErrorMsg(null);
    }
  };

  const handleLoadSample = (content: string) => {
    setContainerInfo(null);
    onChangeRawInput(content);
    const res = onAnalyze(content);
    setErrorMsg(res.ok ? null : res.error ?? null);
  };

  const processContainerFile = (filename: string, rawContent: string) => {
    const parsed = parseJDownloaderContainer(filename, rawContent);
    setContainerInfo(parsed);
    if (parsed.extractedUrls.length === 0) {
      setErrorMsg(parsed.notes[parsed.notes.length - 1] ?? 'Aucun lien exploitable trouvé dans ce conteneur.');
      return;
    }
    const textPayload = parsed.extractedUrls.join('\n');
    onChangeRawInput(textPayload);
    const res = onAnalyze(textPayload);
    setErrorMsg(res.ok ? null : res.error ?? null);
  };

  const handleContainerFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const content = await file.text();
    processContainerFile(file.name, content);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardFeedback('Le presse-papiers est vide.');
        return;
      }
      const next = rawInput.trim() ? `${rawInput.trim()}\n${text.trim()}` : text.trim();
      onChangeRawInput(next);
      setClipboardFeedback('Contenu collé depuis le presse-papiers.');
      setErrorMsg(null);
      setTimeout(() => setClipboardFeedback(null), 2500);
    } catch {
      setClipboardFeedback('Ctrl+V / Cmd+V');
      setTimeout(() => setClipboardFeedback(null), 3000);
    }
  };

  const selectedFilesCount = report
    ? report.packages.reduce((sum, p) => sum + p.items.filter((i) => i.selected).length, 0)
    : 0;
  const selectedTotalBytes = report
    ? report.packages.reduce(
        (sum, p) => sum + p.items.filter((i) => i.selected).reduce((a, b) => a + b.estimatedSizeBytes, 0),
        0
      )
    : 0;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-auto">
      {/* Input & Smart Analysis Zone */}
      <section className="p-5 lg:p-6 border-b border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111621]">
        <div className="max-w-6xl space-y-4">
          <div className="flex flex-wrap lg:flex-nowrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
                {t.lgTitle}
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1">
                {t.lgSubtitle} · Compatible conteneurs JDownloader (.dlc, .crawljob, .ccf, .rsdf, .jdc, .meta4).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_CONTAINER_EXTENSIONS}
                className="sr-only"
                aria-label="Importer un conteneur JDownloader"
                onChange={(e) => {
                  void handleContainerFileChange(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors whitespace-nowrap shrink-0 shadow-2xs"
              >
                <Upload className="w-3.5 h-3.5" />
                Importer .dlc / .crawljob
              </button>
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors whitespace-nowrap shrink-0 shadow-2xs"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                {t.lgPasteClipboard}
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAnalyzeSubmit}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleContainerFileChange(e.dataTransfer.files);
            }}
            className="space-y-3.5"
          >
            <label htmlFor="linkgrabber-input" className="sr-only">
              Liens ou texte contenant des URLs à analyser
            </label>
            <div
              className={`rounded-xl transition-all ${
                dragActive ? 'ring-2 ring-[#D9531E] ring-offset-2 dark:ring-offset-[#111621]' : ''
              }`}
            >
              <textarea
                id="linkgrabber-input"
                rows={5}
                value={rawInput}
                onChange={(e) => {
                  onChangeRawInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Collez des URLs ou glissez-déposez un fichier .dlc, .crawljob, .ccf, .rsdf, .jdc ou .meta4 ici..."
                className="w-full rounded-xl border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#090C12] px-4 py-3 font-mono text-[12.5px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-slate-300 dark:hover:border-white/[0.18] focus:bg-white dark:focus:bg-[#0D111A] transition-colors"
              />
            </div>

            {containerInfo && containerInfo.extractedUrls.length > 0 && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-200 bg-orange-50/75 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25 rounded-lg px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileArchive className="w-4 h-4 text-[#D9531E] dark:text-orange-400 shrink-0" />
                  <span className="font-mono font-medium truncate">{containerInfo.sourceFilename}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    · {containerInfo.notes.join(' · ')}
                  </span>
                </div>
                <span className="font-mono font-semibold text-[#C24515] dark:text-orange-300 tabular-nums whitespace-nowrap">
                  {containerInfo.extractedUrls.length} URL(s) extraites
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/12 border border-red-200 dark:border-red-500/30 rounded-lg px-3.5 py-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {clipboardFeedback && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{clipboardFeedback}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t.lgSamplesLabel}
                </span>
                {SAMPLE_LINK_BATCHES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample.content)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:border-[#D9531E] dark:hover:border-orange-400/70 hover:text-[#C24515] dark:hover:text-orange-300 transition-colors whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => processContainerFile('cinema_luts_4k.crawljob', SAMPLE_CRAWLJOB_CONTENT)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:border-[#D9531E] dark:hover:border-orange-400/70 hover:text-[#C24515] dark:hover:text-orange-300 transition-colors whitespace-nowrap"
                >
                  Exemple .crawljob
                </button>
                <button
                  type="button"
                  onClick={() => processContainerFile('fedora-42.meta4', SAMPLE_META4_CONTENT)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:border-[#D9531E] dark:hover:border-orange-400/70 hover:text-[#C24515] dark:hover:text-orange-300 transition-colors whitespace-nowrap"
                >
                  Exemple .meta4
                </button>
              </div>

              <div className="flex items-center gap-2">
                {rawInput.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeRawInput('');
                      setContainerInfo(null);
                      setErrorMsg(null);
                    }}
                    className="px-3 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                  >
                    {t.lgClearText}
                  </button>
                )}
                <button
                  type="submit"
                  className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.lgAnalyzeBtn}
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Analysis Results & Staged Packages */}
      <section className="flex-1 bg-[#F3F5F8] dark:bg-[#090C12] p-5 lg:p-6">
        {!report ? (
          <div className="max-w-xl mx-auto text-center py-14">
            <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#111621] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center mx-auto mb-3.5 shadow-2xs">
              <GitMerge className="w-5 h-5 text-slate-400 dark:text-slate-400" />
            </div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              En attente de liens à analyser
            </h3>
            <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Choisissez un lot d’exemple ci-dessus ou collez vos propres URLs pour tester la détection des 149+ hébergeurs, la fusion des miroirs et le routage Packagizer.
            </p>
          </div>
        ) : (
          <div className="max-w-6xl space-y-4">
            {/* Compact Analysis Summary Bar */}
            <div className="rd-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  <strong className="font-mono text-slate-900 dark:text-white">{report.rawUrlCount}</strong> URLs extraites
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span>
                  <strong className="font-mono text-slate-900 dark:text-white">{report.packages.length}</strong> paquet(s)
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span>
                  <strong className="font-mono text-[#D9531E] dark:text-orange-400">{report.mirrorsMerged}</strong> miroir(s) fusionné(s)
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span>
                  <strong className="font-mono text-slate-900 dark:text-white">{report.exactDuplicatesRemoved}</strong> doublon(s) retiré(s)
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span>
                  <strong className="font-mono text-slate-900 dark:text-white">{report.trackingParamsStripped}</strong> tracker(s) nettoyé(s)
                </span>
                {report.ignoredByRulesCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span>
                      <strong className="font-mono text-amber-700 dark:text-amber-400">{report.ignoredByRulesCount}</strong> filtré(s) par Packagizer
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onClearStaged}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Vider
                </button>
                <button
                  type="button"
                  disabled={selectedFilesCount === 0}
                  onClick={() => onSendToDownloads(false)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  {t.lgAddPaused}
                </button>
                <button
                  type="button"
                  disabled={selectedFilesCount === 0}
                  onClick={() => onSendToDownloads(true)}
                  className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-45 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.lgSendToDownloads} ({selectedFilesCount} · {formatBytes(selectedTotalBytes)})
                </button>
              </div>
            </div>

            {/* Staged Packages Tree */}
            <div className="rd-surface rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left min-w-[720px]">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0D111A] border-b border-slate-200/90 dark:border-white/[0.08]">
                    <tr className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      <th className="py-2.5 ps-4 pe-3 font-medium">Paquet / Fichier détecté</th>
                      <th className="py-2.5 px-3 font-medium w-44">Hébergeur & Miroirs</th>
                      <th className="py-2.5 px-3 font-medium w-48">Destination Packagizer</th>
                      <th className="py-2.5 px-3 font-medium text-right w-24">Taille est.</th>
                      <th className="py-2.5 ps-3 pe-4 font-medium w-32">Disponibilité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-white/[0.06] text-xs">
                    {report.packages.map((pkg: StagedPackage) => {
                      const pkgBytes = pkg.items.reduce((acc, i) => acc + i.estimatedSizeBytes, 0);
                      const allSelected = pkg.items.every((i) => i.selected);
                      return (
                        <React.Fragment key={pkg.id}>
                          <tr className="bg-slate-50/90 dark:bg-[#161C29]/90">
                            <td className="py-3 ps-4 pe-3">
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={allSelected}
                                  onChange={() => onTogglePackageSelected(pkg.id)}
                                  aria-label={`Sélectionner le paquet ${pkg.name}`}
                                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#D9531E]"
                                />
                                <button
                                  type="button"
                                  onClick={() => onTogglePackageExpanded(pkg.id)}
                                  aria-expanded={pkg.expanded}
                                  aria-label={`${pkg.expanded ? 'Replier' : 'Déplier'} ${pkg.name}`}
                                  className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors"
                                >
                                  {pkg.expanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                                <input
                                  type="text"
                                  value={pkg.name}
                                  onChange={(e) => onRenamePackage(pkg.id, e.target.value)}
                                  aria-label={`Nom du paquet ${pkg.name}`}
                                  className="font-semibold text-[13.5px] text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#D9531E] px-1 py-0.5 min-w-[180px]"
                                />
                                <span className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                  {pkg.items.length} fichier{pkg.items.length > 1 ? 's' : ''}
                                  {pkg.autoExtract ? ' · Extraction auto' : ''}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                              {pkg.matchedRules.length > 0 ? pkg.matchedRules.join(' · ') : 'Auto-groupé'}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11.5px] text-slate-600 dark:text-slate-300 truncate max-w-[220px]" title={pkg.destinationDir}>
                              {pkg.destinationDir}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                              {formatBytes(pkgBytes)}
                            </td>
                            <td className="py-3 ps-3 pe-4 text-emerald-700 dark:text-emerald-400 font-medium">
                              Prêt ({pkg.items.filter((i) => i.selected).length}/{pkg.items.length})
                            </td>
                          </tr>

                          {pkg.expanded &&
                            pkg.items.map((item) => (
                              <tr
                                key={item.id}
                                className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                              >
                                <td className="py-2.5 ps-12 pe-3">
                                  <label className="flex items-start gap-2.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={item.selected}
                                      onChange={() => onToggleItemSelected(pkg.id, item.id)}
                                      className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#D9531E]"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-[13px] font-medium text-slate-900 dark:text-slate-100 truncate">
                                        {item.filename}
                                      </div>
                                      <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                                        {item.category}
                                        {item.archivePartNumber !== undefined && ` · Volume #${item.archivePartNumber}`}
                                        {item.verifyChecksum && ' · SHA-256'}
                                      </div>
                                    </div>
                                  </label>
                                </td>
                                <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                                  <div className="font-medium">{item.hosterName}</div>
                                  {item.mirrors.length > 1 && (
                                    <div className="text-[11.5px] text-[#D9531E] dark:text-orange-400 flex items-center gap-1 mt-0.5">
                                      <Layers className="w-3 h-3 shrink-0" />
                                      +{item.mirrors.length - 1} miroir ({item.mirrors.slice(1).map((m) => m.hosterName).join(', ')})
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11.5px] text-slate-600 dark:text-slate-400 truncate max-w-[220px]" title={item.cleanedUrl}>
                                  {item.cleanedUrl}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                  {formatBytes(item.estimatedSizeBytes)}
                                </td>
                                <td className="py-2.5 ps-3 pe-4">
                                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
                                    <Check className="w-3.5 h-3.5" />
                                    {item.availability === 'mirror_ready' ? 'En ligne + Miroir' : 'En ligne'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Filtered / Ignored Items Disclosure */}
            {report.ignoredItems.length > 0 && (
              <div className="rd-surface rounded-xl px-4 py-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 mb-2">
                  <Filter className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Éléments écartés automatiquement par vos règles Packagizer ({report.ignoredItems.length})
                </div>
                <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                  {report.ignoredItems.map((ign) => (
                    <div key={ign.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono text-slate-800 dark:text-slate-200">{ign.filename}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {' '}· Règle : {ign.ignoredByRule}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRestoreIgnored(ign.id)}
                        className="text-xs font-medium text-[#D9531E] dark:text-orange-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        Restaurer dans la liste
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
