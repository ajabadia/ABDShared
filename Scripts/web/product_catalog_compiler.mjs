/**
 * @file product_catalog_compiler.mjs
 * @brief Compila los 23 productos de la suite desde Contracts + synth.manifest.json + Assets.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  countParameters, deriveCategory, deriveFeatures, deriveFormats,
  deriveSignalPath, deriveSpecs, extractParamSections,
} from './product_specs_deriver.mjs';

const RELEASES_REPO = 'ajabadia/ABDSynths-releases';

function readJsonSafe(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { return null; }
}

function extractThemeColors(sharedRoot, family) {
  const fallback = { primary: '#00c3ff', accent: '#ff8c00' };
  if (!family) return fallback;
  const cssPath = path.join(sharedRoot, 'Assets', 'styles', 'themes', `${family}.css`);
  if (!fs.existsSync(cssPath)) return fallback;
  const css = fs.readFileSync(cssPath, 'utf8');
  const accMatch = css.match(/--color-accent\s*:\s*(#[0-9a-fA-F]{3,8})/);
  const ledMatch = css.match(/--color-led-core\s*:\s*(#[0-9a-fA-F]{3,8})/);
  return {
    primary: accMatch ? accMatch[1] : fallback.primary,
    accent: ledMatch ? ledMatch[1] : (accMatch ? accMatch[1] : fallback.accent),
  };
}

function resolveIconFile(repoDir, productId) {
  const slug = String(productId || '').toLowerCase();
  const cands = [
    path.join(repoDir, 'Assets', 'icons', `${slug}_512.png`),
    path.join(repoDir, 'assets', 'icons', `${slug}_512.png`),
    path.join(repoDir, 'Assets', 'icons', `${slug}.png`),
    path.join(repoDir, 'assets', 'icons', `${slug}.png`),
  ];
  return cands.find((p) => fs.existsSync(p)) || '';
}

function buildAutoCopy(entry, manifest, contract, paramCount) {
  const title = manifest?.brand?.title || entry.repo;
  const sub = manifest?.brand?.subtitle || contract?.displayName || entry.repo;
  const archLabel = entry.archetype === 'suite_tool' ? 'ABDSynths Suite Tool' : `${sub} Emulation`;
  const pInfo = paramCount > 0 ? ` with ${paramCount} contractual parameters` : '';
  const pInfoEs = paramCount > 0 ? ` con ${paramCount} parámetros contractuales` : '';
  return {
    tagline: archLabel,
    taglineEs: entry.archetype === 'suite_tool' ? `Herramienta oficial ${title}` : `Emulación C++20 de ${sub}`,
    description: `${title} (${sub}) built on ABDShared C++20 Zero-JUCE architecture${pInfo}, native CLAP/VST3/Standalone targets and UnitKit UI.`,
    descriptionEs: `${title} (${sub}) construido sobre arquitectura C++20 Zero-JUCE${pInfoEs}, formatos nativos CLAP/VST3/Standalone e interfaz UnitKit.`,
  };
}

export function compileSuiteCatalog(sharedRoot) {
  const suiteRoot = path.resolve(sharedRoot, '..');
  const catalog = readJsonSafe(path.join(sharedRoot, 'Contracts', 'suite_products.json')) || { products: [] };
  const narratives = readJsonSafe(path.join(sharedRoot, 'Contracts', 'web_product_narratives.json'))?.narratives || {};
  const releasesRoot = path.join(suiteRoot, 'ABDSynths-releases');

  return (catalog.products || []).map((entry) => {
    const repoDir = path.join(suiteRoot, entry.repo);
    const manifest = readJsonSafe(path.join(repoDir, 'synth.manifest.json'));
    const contract = entry.contractId ? readJsonSafe(path.join(sharedRoot, 'Contracts', `${entry.contractId}.json`)) : null;
    const paramSpec = entry.parameterSpecId ? readJsonSafe(path.join(sharedRoot, 'Contracts', `${entry.parameterSpecId}.json`)) : null;
    const relManifest = readJsonSafe(path.join(releasesRoot, 'manifests', `${entry.productId}.json`));
    const nar = narratives[entry.productId] || {};

    const paramCount = countParameters(paramSpec);
    const autoCopy = buildAutoCopy(entry, manifest, contract, paramCount);
    const colors = extractThemeColors(sharedRoot, manifest?.theme?.defaultFamily || 'd50');
    const iconAbsPath = resolveIconFile(repoDir, entry.productId);
    const formats = deriveFormats(entry);
    const version = relManifest?.version || '0.1.0';
    const channels = relManifest?.channels || {};

    return {
      id: entry.productId,
      productId: entry.productId,
      repo: entry.repo,
      archetype: entry.archetype,
      name: manifest?.brand?.title || entry.repo,
      tagline: nar.tagline || autoCopy.tagline,
      taglineEs: nar.taglineEs || autoCopy.taglineEs,
      description: nar.description || autoCopy.description,
      descriptionEs: nar.descriptionEs || autoCopy.descriptionEs,
      version,
      icon: iconAbsPath ? `/images/icons/${entry.productId}_512.png` : '/images/instruments/hero_junio_601_render.png',
      iconAbsPath,
      image: iconAbsPath ? `/images/icons/${entry.productId}_512.png` : '/images/instruments/hero_junio_601_render.png',
      category: nar.category || deriveCategory(entry, manifest),
      price: 'Free / Open Release',
      formats,
      colors,
      specs: deriveSpecs({ entry, manifest, contract, paramSpec }),
      signalPath: deriveSignalPath({ entry, manifest }),
      features: deriveFeatures({ entry, manifest, contract, paramSpec }),
      contractSummary: {
        contractId: entry.contractId || null,
        parameterSpecId: entry.parameterSpecId || null,
        engineTypeId: manifest?.engine?.typeId || entry.engineTypeId || null,
        hardwareModel: contract?.displayName || contract?.modelName || manifest?.brand?.subtitle || entry.repo,
        paramCount,
        sections: extractParamSections(paramSpec),
        bankMode: manifest?.banks?.mode || 'abdbank',
        fxRack: Array.isArray(manifest?.fxRack) ? manifest.fxRack : [],
        tools: Object.entries(manifest?.tools || {}).filter(([, v]) => v === true).map(([k]) => k),
      },
      releases: {
        manifestUrl: `https://raw.githubusercontent.com/${RELEASES_REPO}/main/manifests/${entry.productId}.json`,
        releasePageUrl: relManifest?.releaseUrl || `https://github.com/${RELEASES_REPO}/releases`,
        channel: relManifest?.channel || (relManifest?.prerelease ? 'beta' : 'prod'),
        assets: relManifest?.assets || { windows: '', macos: '', linux: '' },
        sha256: relManifest?.sha256 || {},
        channels,
      },
    };
  });
}
