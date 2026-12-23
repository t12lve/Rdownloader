import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { HOSTER_CATEGORIES, parseImportedHosters } from '../core/hosterRegistry';
import type { TranslationDictionary } from '../core/i18n';
import type { HosterCategory, HosterPlugin } from '../core/types';

interface HostersViewProps {
  t: TranslationDictionary;
  hosters: HosterPlugin[];
  onToggleHoster: (id: string) => void;
  onSetAllEnabled: (enabled: boolean) => void;
  onImportHosters: (added: HosterPlugin[]) => void;
  onDeleteCustomHoster: (id: string) => void;
  onResetHosters: () => void;
}

export const HostersView: React.FC<HostersViewProps> = ({
  t,
  hosters,
  onToggleHoster,
  onSetAllEnabled,
  onImportHosters,
  onDeleteCustomHoster,
  onResetHosters,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | HosterCategory>('all');
  const [search, setSearch] = useState('');
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importText, setImportText] = useState('');
  const [importCategory, setImportCategory] = useState<HosterCategory>('Hébergeurs de fichiers');
  const [importStatus, setImportStatus] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);

  const stats = useMemo(() => {
    const enabledCount = hosters.filter((h) => h.enabled).length;
    const totalDomains = hosters.reduce((sum, h) => sum + h.domains.length, 0);
    const debridCount = hosters.filter((h) => h.supportsDebrid).length;
    const decrypterCount = hosters.filter((h) => h.isDecrypter).length;
    return { enabledCount, totalDomains, debridCount, decrypterCount };
  }, [hosters]);

  const categoryCounts = useMemo(() => {
    const map = new Map<HosterCategory, number>();
    for (const h of hosters) {
      map.set(h.category, (map.get(h.category) ?? 0) + 1);
    }
    return map;
  }, [hosters]);

  const filteredHosters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hosters.filter((h) => {
      if (selectedCategory !== 'all' && h.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.category.toLowerCase().includes(q) ||
        h.domains.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [hosters, selectedCategory, search]);

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) {
      setImportStatus({
        type: 'err',
        message: 'Collez au moins un domaine, une URL, un nom de plugin .java ou un tableau JSON.',
      });
      return;
    }
    const { added, skippedCount } = parseImportedHosters(importText, hosters, importCategory);
    if (added.length === 0) {
      setImportStatus({
        type: 'err',
        message: `Aucun nouvel hébergeur ajouté (${skippedCount} doublon(s) ou entrée(s) invalide(s)).`,
      });
      return;
    }
    onImportHosters(added);
    setImportText('');
    setImportStatus({
      type: 'ok',
      message: `${added.length} nouvel(s) hébergeur(s) importé(s) et actif(s) dans le Collecteur${
        skippedCount > 0 ? ` (${skippedCount} déjà présent(s))` : ''
      }.`,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(hosters, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rdownloader-hosters-registry.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Header Summary */}
      <div className="px-5 lg:px-6 py-4 border-b border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#11121A]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
              {t.hsTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
              {stats.enabledCount} / {hosters.length} plugins
              <span aria-hidden="true"> · </span>
              {stats.totalDomains} domaines
              <span aria-hidden="true"> · </span>
              {stats.debridCount} débrideurs
              <span aria-hidden="true"> · </span>
              {stats.decrypterCount} décrypteurs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImportPanel((v) => !v)}
              className="rd-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              {t.hsImportBtn}
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#181924] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0 shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              {t.hsExportJsonBtn}
            </button>
            <button
              type="button"
              onClick={() => onSetAllEnabled(stats.enabledCount < hosters.length)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#181924] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0 shadow-2xs"
            >
              {stats.enabledCount < hosters.length ? t.hsEnableAll : t.hsDisableAll}
            </button>
            <button
              type="button"
              onClick={onResetHosters}
              title="Réinitialiser la liste par défaut"
              aria-label="Réinitialiser le catalogue d'hébergeurs"
              className="p-2 rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#181924] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.07] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Collapsible Custom Hoster Importer */}
        {showImportPanel && (
          <form
            onSubmit={handleImportSubmit}
            className="mt-4 pt-4 border-t border-slate-200/80 dark:border-white/[0.08] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="hosters-import-input" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Importer des domaines, URLs, noms de plugins JDownloader (.java) ou JSON
              </label>
              <select
                aria-label="Catégorie des hébergeurs importés"
                value={importCategory}
                onChange={(e) => setImportCategory(e.target.value as HosterCategory)}
                className="h-8.5 px-2.5 text-xs rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F4F1EE] dark:bg-[#0E0F16] text-slate-800 dark:text-slate-100"
              >
                {HOSTER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              id="hosters-import-input"
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="mon-hebergeur.io&#10;https://cdn.example-mirror.org/files/&#10;FastShareCom.java"
              className="w-full px-3.5 py-2.5 font-mono text-xs rounded-xl border border-slate-200/90 dark:border-white/[0.1] bg-[#F4F1EE] dark:bg-[#09090D] text-slate-900 dark:text-slate-100"
            />
            {importStatus && (
              <p
                role="status"
                className={`text-xs ${
                  importStatus.type === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {importStatus.message}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportPanel(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Fermer
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter au registre
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Category Filter Strip + Search */}
      <div className="px-5 lg:px-6 py-3 border-b border-slate-200/90 dark:border-white/[0.08] bg-[#F8F6F4] dark:bg-[#0E0F16] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 max-w-full">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white border border-slate-200/90 dark:border-white/[0.12] shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Tous ({hosters.length})
          </button>
          {HOSTER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white border border-slate-200/90 dark:border-white/[0.12] shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat} ({categoryCounts.get(cat) ?? 0})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-68 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher hôte ou domaine..."
            aria-label="Rechercher un hébergeur ou un domaine"
            className="w-full h-9 ps-8.5 pe-3 text-xs rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#181924] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
          />
        </div>
      </div>

      {/* Dense Hosters Table */}
      <div className="flex-1 overflow-auto bg-white dark:bg-[#11121A]">
        {filteredHosters.length === 0 ? (
          <div className="py-16 text-center px-6">
            <Globe className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Aucun hébergeur ne correspond à « {search} »
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Vous pouvez importer ce domaine directement via le bouton « Importer des hôtes ».
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs min-w-[760px]">
            <thead className="sticky top-0 z-10 bg-[#F4F1EE] dark:bg-[#0E0F16] border-b border-slate-200/90 dark:border-white/[0.08] text-slate-600 dark:text-slate-400">
              <tr>
                <th className="py-2.5 ps-5 pe-3 font-medium w-16">Actif</th>
                <th className="py-2.5 px-3 font-medium w-48">Hébergeur</th>
                <th className="py-2.5 px-3 font-medium w-44">Catégorie</th>
                <th className="py-2.5 px-3 font-medium">Domaines pris en charge</th>
                <th className="py-2.5 px-3 font-medium text-right w-24">Segments</th>
                <th className="py-2.5 ps-3 pe-5 font-medium w-44">Capacités</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/75 dark:divide-white/[0.06]">
              {filteredHosters.map((h) => (
                <tr
                  key={h.id}
                  className={`hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors ${
                    h.enabled ? '' : 'opacity-50'
                  }`}
                >
                  <td className="py-2.5 ps-5 pe-3">
                    <input
                      type="checkbox"
                      checked={h.enabled}
                      onChange={() => onToggleHoster(h.id)}
                      aria-label={`Activer l'hébergeur ${h.name}`}
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#C41930]"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-[13px] font-medium text-slate-900 dark:text-white">
                    <div className="flex items-center gap-2">
                      <span>{h.name}</span>
                      {h.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomHoster(h.id)}
                          aria-label={`Supprimer l'hébergeur personnalisé ${h.name}`}
                          className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{h.category}</td>
                  <td className="py-2.5 px-3 font-mono text-[11.5px] text-slate-600 dark:text-slate-300">
                    {h.domains.join(', ')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {h.maxChunks}x
                  </td>
                  <td className="py-2.5 ps-3 pe-5 text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      {h.supportsResume && (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Reprise</span>
                        </>
                      )}
                      {h.supportsDebrid && <span>· Débrideur</span>}
                      {h.isDecrypter && <span>· Décrypteur</span>}
                      {h.isCustom && <span>· Importé</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
