/* ブラウザの中で計算エンジン（Python）を動かす Web Worker（D-055）。
   メイン画面から {id, op, args} を受け、結果を {id, ok, value|error} で返す。
   op: 'init'（Python と同梱データの読み込み）, 'call'（webapi.call）, 'world', 'add_world', 'finish' */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
importScripts(PYODIDE + 'pyodide.js');
let py = null, api = null;

const say = s => postMessage({ progress: s });
async function init(bundleUrl) {
  say('Python本体を取得中（約10MB）');
  py = await loadPyodide({ indexURL: PYODIDE });
  say('numpy・scipy を取得中（約20MB）');
  await py.loadPackage(['numpy', 'scipy']);
  say('同梱データを取得中（約3MB）');
  const bundle = await (await fetch(bundleUrl)).json();
  say('起動中');     // {files: {"src/champs/x.py": "...", "data/usage.json": "..."}}
  const made = new Set();
  for (const [path, text] of Object.entries(bundle.files)) {
    const dir = '/app/' + path.split('/').slice(0, -1).join('/');
    if (!made.has(dir)) { py.FS.mkdirTree(dir); made.add(dir); }
    py.FS.writeFile('/app/' + path, text, { encoding: 'utf8' });
  }
  py.runPython("import sys\nsys.path.insert(0, '/app/src')");
  api = py.pyimport('champs.assist.webapi');
  return 'ready';
}

onmessage = async e => {
  const { id, op, args } = e.data;
  try {
    let value;
    if (op === 'init') value = await init(args[0]);
    else if (op === 'call') value = api.call(...args);
    else if (op === 'world') value = api.world(...args);
    else if (op === 'add_world') value = api.add_world(...args);
    else if (op === 'finish') value = api.finish(...args);
    else throw new Error('unknown op ' + op);
    postMessage({ id, ok: true, value });
  } catch (err) { postMessage({ id, ok: false, error: String(err && err.message || err) }); }
};
