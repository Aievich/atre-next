import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createContext, runInContext} from 'node:vm';
import {buildDatasets} from '../src/data-model.mjs';
import {demoInvestmentDataset} from '../src/demo-subscription.mjs';
import {readShowcaseIncome,incomeTree} from './showcase-income.mjs';
import {regionKey} from '../src/budget-showcase-model.mjs';

const read = path => readFile(path, 'utf8');
const inline = code => code.replace(/^(?:import .+;\r?\n|export )/gm, '');

function districtGeometry(geometry, territories) {
  const groups = new Map();
  const assignment = new Map(territories.map(({name,district})=>[regionKey(name),district]));
  for (const shape of geometry) {
    const district = assignment.get(regionKey(shape.name));
    if (!district) continue;
    if (!groups.has(district)) groups.set(district,[]);
    groups.get(district).push(shape.path);
  }
  return [...groups].map(([id,paths])=>{
    const edges = new Map();
    for (const path of paths) for (const ring of path.matchAll(/M([^Z]+)Z/g)) {
      const vertices = ring[1].split('L');
      vertices.forEach((from,i)=>{
        const to = vertices[(i+1)%vertices.length];
        if (from===to) return;
        const key = [from,to].sort().join('|');
        if (edges.has(key)) edges.delete(key);
        else edges.set(key,`M${from}L${to}`);
      });
    }
    return {id,path:paths.join(''),outline:[...edges.values()].join('')};
  });
}

export async function buildBudgetShowcase(incomeFolder) {
  const context = createContext({});
  for (const name of ['d3-array', 'd3-geo']) {
    runInContext(await read(`public/vendor/${name}.js`), context);
  }
  const {d3} = context;
  const collection = JSON.parse(await read('public/geo/russia-regions.geojson'));
  const supplemental = JSON.parse(await read('public/geo/showcase-ukr-adm1.geojson'));
  const labels = new Map([
    ['Autonomous Republic of Crimea','Республика Крым'],['Sevastopol','г. Севастополь'],
    ['Zaporizhia Oblast','Запорожская область'],['Donetsk Oblast','Донецкая Народная Республика'],
    ['Luhansk Oblast','Луганская Народная Республика'],['Kherson Oblast','Херсонская область']
  ]);
  collection.features.push(...supplemental.features.map(feature=>({
    ...feature,properties:{name:labels.get(feature.properties.shapeName)}
  })));
  const reverse = polygon => polygon.map(ring => [...ring].reverse());
  const features = collection.features.map(feature => {
    if (d3.geoArea(feature) <= 2 * Math.PI) return feature;
    const {type, coordinates} = feature.geometry;
    return {...feature, geometry: {type, coordinates: type === 'Polygon' ?
      reverse(coordinates) : coordinates.map(reverse)}};
  });
  const projection = d3.geoAzimuthalEquidistant().rotate([-100, -60])
    .fitExtent([[13, 10], [867, 390]], {type: 'FeatureCollection', features});
  const path = d3.geoPath(projection).digits(1);
  const geometry = features.map(feature => ({name: feature.properties.name, path: path(feature)}));

  const income = incomeFolder ? await readShowcaseIncome(incomeFolder) : null;
  if (income) {
    income.categories = incomeTree(income.categories);
    console.log(JSON.stringify(income.checks));
  }
  const siteSets = [...buildDatasets(JSON.parse(await read('data/source-corpus.json'))), demoInvestmentDataset(true)];
  const worldProjection = d3.geoNaturalEarth1().fitExtent([[8,8],[872,390]],{type:'Sphere'});
  const worldPath = d3.geoPath(worldProjection).digits(1);
  const world = JSON.parse(await read('public/geo/countries-display.json')).features.map(feature =>
    ({name:feature.properties.name,code:feature.properties.code,path:worldPath(feature)}));
  const points = [
    ['город Байконур',63.32,45.62],['Федеральная территория "Сириус"',39.97,43.41]
  ].map(([name,lon,lat])=>({name,point:projection([lon,lat]).map(x=>Math.round(x))}));
  const [html, css, font, logo, mapLicense, fontLicense, ...modules] = await Promise.all([
    read('src/budget-showcase.html'), read('src/budget-showcase.css'),
    readFile('public/fonts/raleway-cyr-lat.woff2'), readFile('public/brand/logo-full-dark.svg'),
    read('public/geo/russia-regions-LICENSE.txt'), read('public/fonts/OFL.txt'),
    ...['model', 'assistant', 'import', 'catalog', ''].map(suffix => read(`src/budget-showcase${suffix ? '-' + suffix : ''}.mjs`))
  ]);
  const voice = await read('src/voice-commands.mjs');
  const speechSession = voice.slice(voice.indexOf('export function recognitionError('));
  const app = [inline(speechSession),...modules.map(inline)].join('\n');
  const output = html
    .replace('__LOGO__', 'data:image/svg+xml;base64,' + logo.toString('base64'))
    .replace('/*__STYLE__*/', () => css.replace('__FONT__', 'data:font/woff2;base64,' + font.toString('base64')))
    .replace('__DATA__', () => JSON.stringify({geometry, districts:districtGeometry(geometry,income?.territories || []),
      points, world, siteSets, income}).replaceAll('<', '\\u003c'))
    .replace('/*__APP__*/', () => app)
    .replace('</html>', () => `<!-- Click That ’Hood\n${mapLicense}\nRaleway\n${fontLicense}\n-->\n</html>`);
  const dir = incomeFolder ? '.local' : 'dist';
  await mkdir(dir, {recursive: true});
  await writeFile(`${dir}/${incomeFolder ? 'dataset-showcase' : 'budget-showcase'}.html`, output);
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/build-budget-showcase.mjs')) {
  await buildBudgetShowcase(process.argv[2]);
  console.log(process.argv[2] ? 'Built .local/dataset-showcase.html' : 'Built dist/budget-showcase.html');
}
