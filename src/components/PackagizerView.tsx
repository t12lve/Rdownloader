import React, { useMemo, useState } from 'react';
import { Check, FlaskConical, Plus, Trash2 } from 'lucide-react';
import {
  detectArchivePart,
  detectHoster,
  evaluatePackagizerRules,
  extractFilenameFromUrl,
  joinOsPath,
} from '../core/smartLinks';
import type { TranslationDictionary } from '../core/i18n';
import type { AppSettings, HosterPlugin, PackagizerRule, Priority } from '../core/types';

interface PackagizerViewProps {
  t: TranslationDictionary;
  rules: PackagizerRule[];
  hosters: HosterPlugin[];
  settings: AppSettings;
  onAddRule: (rule: PackagizerRule) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
}

const PRIORITY_TEXT: Record<Priority | 'keep', string> = {
  high: 'Haute',
  normal: 'Normale',
  low: 'Basse',
  keep: 'Inchangée',
};

export const PackagizerView: React.FC<PackagizerViewProps> = ({
  t,
  rules,
  hosters,
  settings,
  onAddRule,
  onToggleRule,
  onDeleteRule,
}) => {
  const [name, setName] = useState('');
  const [matchDomain, setMatchDomain] = useState('');
  const [matchExtension, setMatchExtension] = useState('');
  const [matchFilenamePattern, setMatchFilenamePattern] = useState('');
  const [onlyArchives, setOnlyArchives] = useState(false);
  const [actionSubfolder, setActionSubfolder] = useState('');
  const [actionPriority, setActionPriority] = useState<Priority | 'keep'>('keep');
  const [actionAutoExtract, setActionAutoExtract] = useState(false);
  const [actionVerifySha256, setActionVerifySha256] = useState(false);
  const [actionIgnore, setActionIgnore] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [testUrl, setTestUrl] = useState(
    'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso'
  );

  const testEvaluation = useMemo(() => {
    const trimmed = testUrl.trim();
    if (!trimmed) return null;
    const hoster = detectHoster(trimmed, hosters);
    const filename = extractFilenameFromUrl(trimmed, hoster);
    const archive = detectArchivePart(filename);
    const evalRes = evaluatePackagizerRules(
      trimmed,
      filename,
      archive.isArchivePart,
      rules,
      settings.verifyChecksumsByDefault
    );
    const finalPath = joinOsPath(settings.baseDownloadDir, evalRes.subfolder, settings.platform);
    return { hoster, filename, evalRes, finalPath };
  }, [testUrl, rules, hosters, settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Donnez un nom clair à votre règle Packagizer.');
      return;
    }
    if (!matchDomain.trim() && !matchExtension.trim() && !matchFilenamePattern.trim() && !onlyArchives) {
      setFormError('Définissez au moins une condition (domaine, extension, motif ou archives).');
      return;
    }

    onAddRule({
      id: `rule_${Date.now()}`,
      name: name.trim(),
      enabled: true,
      matchDomain: matchDomain.trim(),
      matchExtension: matchExtension.trim(),
      matchFilenamePattern: matchFilenamePattern.trim(),
      onlyArchives,
      actionSubfolder: actionSubfolder.trim(),
      actionPriority,
      actionAutoExtract,
      actionVerifySha256,
      actionIgnore,
    });

    setName('');
    setMatchDomain('');
    setMatchExtension('');
    setMatchFilenamePattern('');
    setOnlyArchives(false);
    setActionSubfolder('');
    setActionPriority('keep');
    setActionAutoExtract(false);
    setActionVerifySha256(false);
    setActionIgnore(false);
    setFormError(null);
  };

  return (
    <div className="h-full overflow-auto p-5 lg:p-6 bg-[#F3F5F8] dark:bg-[#090C12]">
      <div className="max-w-6xl space-y-6">
        {/* Live Rule Tester */}
        <section className="rd-surface rounded-xl p-5 lg:p-6">
          <div className="flex items-center gap-2 mb-3.5">
            <FlaskConical className="w-4 h-4 text-[#D9531E] dark:text-orange-400" />
            <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
              {t.pkTesterTitle}
            </h2>
          </div>
          <label htmlFor="packagizer-test-url" className="sr-only">
            URL de test pour vérifier les règles Packagizer
          </label>
          <input
            id="packagizer-test-url"
            type="url"
            value={testUrl}
            onChange={(e) => setTestUrl(e.target.value)}
            placeholder="Collez n'importe quelle URL pour vérifier son routage..."
            className="w-full h-10 px-3.5 text-xs font-mono rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
          />

          {testEvaluation && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4 pt-4 border-t border-slate-200/80 dark:border-white/[0.08] text-xs">
              <div>
                <p className="text-slate-600 dark:text-slate-400">Hébergeur & Fichier</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-1 truncate">
                  {testEvaluation.hoster.name}
                </p>
                <p className="font-mono text-[11.5px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                  {testEvaluation.filename}
                </p>
              </div>
              <div>
                <p className="text-slate-600 dark:text-slate-400">Règles déclenchées</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-1">
                  {testEvaluation.evalRes.matchedRuleNames.length > 0
                    ? testEvaluation.evalRes.matchedRuleNames.join(' · ')
                    : 'Aucune règle spécifique'}
                </p>
              </div>
              <div>
                <p className="text-slate-600 dark:text-slate-400">Dossier de destination</p>
                <p className="font-mono text-[11.5px] text-slate-900 dark:text-slate-100 mt-1 break-all">
                  {testEvaluation.evalRes.ignored ? 'Ignoré automatiquement' : testEvaluation.finalPath}
                </p>
              </div>
              <div>
                <p className="text-slate-600 dark:text-slate-400">Actions appliquées</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-1">
                  {testEvaluation.evalRes.ignored
                    ? 'Exclu du collecteur'
                    : `Priorité ${PRIORITY_TEXT[testEvaluation.evalRes.priority]}${
                        testEvaluation.evalRes.autoExtract ? ' · Extraction auto' : ''
                      }${testEvaluation.evalRes.verifyChecksum ? ' · SHA-256' : ''}`}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Existing Rules Table */}
        <section className="rd-surface rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
                {t.pkActiveRulesTitle} ({rules.filter((r) => r.enabled).length}/{rules.length})
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-0.5">
                Exécutées dans l’ordre sur chaque lien analysé par le Collecteur et exportées dans le binaire Rust.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs min-w-[700px]">
              <thead className="bg-[#F8FAFC] dark:bg-[#0D111A] border-b border-slate-200/90 dark:border-white/[0.08] text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 ps-5 pe-3 font-medium w-16">Actif</th>
                  <th className="py-2.5 px-3 font-medium">Nom de la règle</th>
                  <th className="py-2.5 px-3 font-medium">Conditions</th>
                  <th className="py-2.5 px-3 font-medium">Actions</th>
                  <th className="py-2.5 ps-3 pe-5 font-medium text-right w-20">Suppr.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/75 dark:divide-white/[0.06]">
                {rules.map((rule) => {
                  const conditions: string[] = [];
                  if (rule.matchDomain) conditions.push(`Domaine : ${rule.matchDomain}`);
                  if (rule.matchExtension) conditions.push(`Ext : .${rule.matchExtension.replace(/,/g, ', .')}`);
                  if (rule.matchFilenamePattern) conditions.push(`Motif : /${rule.matchFilenamePattern}/`);
                  if (rule.onlyArchives) conditions.push('Archives uniquement');

                  const actions: string[] = [];
                  if (rule.actionIgnore) {
                    actions.push('Ignorer le lien');
                  } else {
                    if (rule.actionSubfolder) actions.push(`Sous-dossier : ${rule.actionSubfolder}`);
                    if (rule.actionPriority !== 'keep') actions.push(`Priorité ${PRIORITY_TEXT[rule.actionPriority]}`);
                    if (rule.actionAutoExtract) actions.push('Extraction auto');
                    if (rule.actionVerifySha256) actions.push('SHA-256');
                  }

                  return (
                    <tr
                      key={rule.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors ${
                        rule.enabled ? '' : 'opacity-50'
                      }`}
                    >
                      <td className="py-3 ps-5 pe-3">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={() => onToggleRule(rule.id)}
                          aria-label={`Activer la règle ${rule.name}`}
                          className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#D9531E]"
                        />
                      </td>
                      <td className="py-3 px-3 text-[13px] font-medium text-slate-900 dark:text-white">
                        {rule.name}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11.5px] text-slate-600 dark:text-slate-300">
                        {conditions.join(' · ')}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                        {actions.join(' · ') || 'Aucune modification'}
                      </td>
                      <td className="py-3 ps-3 pe-5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRule(rule.id)}
                          aria-label={`Supprimer la règle ${rule.name}`}
                          className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Add New Rule Form */}
        <section className="rd-surface rounded-xl p-5 lg:p-6">
          <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white mb-4">
            {t.pkNewRuleTitle}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="rule-name" className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nom de la règle
                </label>
                <input
                  id="rule-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Vidéos 4K vers Médias"
                  className="w-full h-9.5 px-3 rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="rule-domain" className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Domaine / Hébergeur
                </label>
                <input
                  id="rule-domain"
                  type="text"
                  value={matchDomain}
                  onChange={(e) => setMatchDomain(e.target.value)}
                  placeholder="Ex : youtube.com, vimeo.com"
                  className="w-full h-9.5 px-3 font-mono rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="rule-ext" className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Extensions (sans point)
                </label>
                <input
                  id="rule-ext"
                  type="text"
                  value={matchExtension}
                  onChange={(e) => setMatchExtension(e.target.value)}
                  placeholder="Ex : mp4, mkv, webm"
                  className="w-full h-9.5 px-3 font-mono rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="rule-pattern" className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Motif nom de fichier (Regex)
                </label>
                <input
                  id="rule-pattern"
                  type="text"
                  value={matchFilenamePattern}
                  onChange={(e) => setMatchFilenamePattern(e.target.value)}
                  placeholder="Ex : (2160p|4K)"
                  className="w-full h-9.5 px-3 font-mono rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-200/80 dark:border-white/[0.08]">
              <div>
                <label htmlFor="rule-subfolder" className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Sous-dossier de destination
                </label>
                <input
                  id="rule-subfolder"
                  type="text"
                  value={actionSubfolder}
                  onChange={(e) => setActionSubfolder(e.target.value)}
                  placeholder="Ex : Vidéos/4K"
                  disabled={actionIgnore}
                  className="w-full h-9.5 px-3 font-mono rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white disabled:opacity-50 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="rule-priority" className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Priorité attribuée
                </label>
                <select
                  id="rule-priority"
                  value={actionPriority}
                  onChange={(e) => setActionPriority(e.target.value as Priority | 'keep')}
                  disabled={actionIgnore}
                  className="w-full h-9.5 px-3 rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white disabled:opacity-50 transition-colors"
                >
                  <option value="keep">Ne pas modifier</option>
                  <option value="high">Haute</option>
                  <option value="normal">Normale</option>
                  <option value="low">Basse</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-5">
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyArchives}
                    onChange={(e) => setOnlyArchives(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#D9531E]"
                  />
                  Archives seules
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={actionAutoExtract}
                    onChange={(e) => setActionAutoExtract(e.target.checked)}
                    disabled={actionIgnore}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#D9531E]"
                  />
                  Extraction auto
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={actionVerifySha256}
                    onChange={(e) => setActionVerifySha256(e.target.checked)}
                    disabled={actionIgnore}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#D9531E]"
                  />
                  SHA-256
                </label>
                <label className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={actionIgnore}
                    onChange={(e) => setActionIgnore(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-red-600"
                  />
                  Ignorer ces liens
                </label>
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.pkAddRuleBtn}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
