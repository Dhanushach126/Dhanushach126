import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeaderCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard,
} from './lib/cards.mjs';
import { buildPortraitMatrix } from './lib/portrait.mjs';
import { buildSampleData } from './lib/sample-data.mjs';
import { escapeXml } from './lib/utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

function pictureBlock(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" /><img alt="${escapeXml(alt)}" src="profile/cards/${name}-light.svg" width="${width}" /></picture>`;
}

function buildReadme(config) {
  const user = config.username;
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, offset) => {
      const idx = i + offset + 1;
      const alt = `${proj.name} project card — ${proj.description}`;
      return `<a href="${escapeXml(proj.url)}">${pictureBlock(`project-${idx}`, alt, '49%')}</a>`;
    });
    projectRows.push(`<p align="center">\n${pair.join(' ')}\n</p>`);
  }

  const linkItems = links.map((link, idx) => {
    const alt = `${link.label} profile link`;
    return `<a href="${escapeXml(link.url)}">${pictureBlock(`link-${idx + 1}`, alt, '23%')}</a>`;
  });

  const sections = [
    `<p align="center">\n${pictureBlock('header', `${user} animated profile header`, '100%')}\n</p>`,
    `<p align="center">\n${pictureBlock('about', `${user} about git log`, '100%')}\n</p>`,
    `<p align="center">\n${pictureBlock('stack', `${user} tech stack`, '100%')}\n</p>`,
    `<p align="center">\n${pictureBlock('stats', `${user} GitHub statistics`, '49%')} ${pictureBlock('languages', `${user} top languages waffle chart`, '49%')}\n</p>`,
    `<p align="center">\n${pictureBlock('streak', `${user} 52-week contribution graph and streaks`, '100%')}\n</p>`,
    `<p align="center">\n${pictureBlock('projects-header', `${user} projects section heading`, '100%')}\n</p>`,
    ...projectRows,
    `<p align="center">\n${linkItems.join(' ')}\n</p>`,
    `<p align="center">\n${pictureBlock('footer', 'git push origin main everything up-to-date footer', '100%')}\n</p>`,
  ];

  return sections.join('\n\n') + '\n';
}

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  let data;
  if (fs.existsSync(DATA_PATH)) {
    data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  } else {
    data = buildSampleData(config);
    console.log('profile/data/github.json not found — rendering Stats, Languages, and Streak with Sample data.');
  }

  const portraitMatrix = await buildPortraitMatrix(ROOT_DIR, config);
  fs.mkdirSync(CARDS_DIR, { recursive: true });

  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const expectedFiles = new Set();

  for (const mode of ['light', 'dark']) {
    const p = config.colors[mode];
    const outputs = [
      ['header', await renderHeaderCard({ config, portraitMatrix, mode, p })],
      ['about', await renderAboutCard({ config, p })],
      ['stack', await renderStackCard({ config, mode, p })],
      ['stats', await renderStatsCard({ data, p })],
      ['languages', await renderLanguagesCard({ data, p })],
      ['streak', await renderStreakCard({ data, mode, p })],
      ['projects-header', await renderProjectsHeaderCard({ config, p })],
      ['footer', await renderFooterCard({ p })],
    ];

    for (let i = 0; i < projects.length; i++) {
      outputs.push([
        `project-${i + 1}`,
        await renderProjectCard({ project: projects[i], index: i, p }),
      ]);
    }

    for (let i = 0; i < links.length; i++) {
      outputs.push([
        `link-${i + 1}`,
        await renderLinkCard({ link: links[i], index: i, mode, p }),
      ]);
    }

    for (const [name, svg] of outputs) {
      const file = `${name}-${mode}.svg`;
      expectedFiles.add(file);
      fs.writeFileSync(path.join(CARDS_DIR, file), svg, 'utf8');
    }
  }

  // Clean up stale SVGs if projects/links count changes
  for (const file of fs.readdirSync(CARDS_DIR)) {
    if (file.endsWith('.svg') && !expectedFiles.has(file)) {
      fs.unlinkSync(path.join(CARDS_DIR, file));
    }
  }

  fs.writeFileSync(README_PATH, buildReadme(config), 'utf8');
  console.log(`Rendered ${expectedFiles.size} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
