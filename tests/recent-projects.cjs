// Exercise the desktop menu with temporary files and isolated IDE storage.
const assert = require("assert").strict;
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { promisify } = require("util");

const source = name => fs.readFileSync(path.join(__dirname, "../microBlock-IDE/js", name), "utf8");
const app = source("app.js");
const menu = source("menu.js");

async function checkRecentProjects() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "microblock-recent-"));
    const first = path.join(dir, "first.mby");
    const second = path.join(dir, "second.mby");
    const recovery = JSON.stringify([{ name: "first", data: '{"main.py":"print(1)"}' }]);
    const storage = new Map([
        ["recentProjectPaths", JSON.stringify([first, second])],
        ["projectHistoryV1", recovery]
    ]);
    const current = { "main.py": "print('unsaved')" };
    const errors = [];
    let recent, confirmations = 0;
    const context = vm.createContext({
        isElectron: true, path, os, nodeFS: fs, readFileAsync: promisify(fs.readFile),
        localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
        remote: { Menu: {
            buildFromTemplate: template => template,
            setApplicationMenu: template => {
                const file = template.find(item => item.label === "File");
                recent = file.submenu.find(item => item.label === "Recent Projects").submenu;
            }
        } },
        vFSTree: current, NotifyE: message => errors.push(message),
        confirmProjectChange: async () => { confirmations++; return true; }
    });
    const run = code => vm.runInContext(code, context);
    try {
        fs.writeFileSync(first, "{}");
        fs.writeFileSync(second, "{}");
        run(menu);
        run(app.slice(0, app.indexOf("var blocklyWorkspace")));
        run(app.slice(app.indexOf("let openProjectFromData ="), app.indexOf('$("#open-project").click(async')));
        run('projectFilePath = "working.mby"');
        assert.equal(recent.length, 2);

        fs.unlinkSync(first);
        await recent[0].click();
        assert.equal(confirmations, 0);
        assert.equal(errors.pop(), "Project file not found.");
        assert.equal(recent[0].label, "second.mby");
        assert.deepEqual(JSON.parse(storage.get("recentProjectPaths")), [second]);

        // Access denied does not mean the file disappeared.
        const read = context.readFileAsync;
        context.readFileAsync = async () => { throw Object.assign(new Error("Access denied"), { code: "EACCES" }); };
        await recent[0].click();
        assert.match(errors.pop(), /Access denied/);
        assert.deepEqual(JSON.parse(storage.get("recentProjectPaths")), [second]);
        context.readFileAsync = read;

        // The file can also disappear while the confirmation dialog is open.
        context.confirmProjectChange = async () => { fs.unlinkSync(second); return true; };
        await recent[0].click();
        assert.deepEqual(errors, ["Project file not found."]);
        assert.equal(recent[0].enabled, false);
        assert.equal(storage.get("recentProjectPaths"), "[]");
        assert.equal(run("projectFilePath"), "working.mby");
        assert.equal(context.vFSTree, current);
        assert.equal(storage.get("projectHistoryV1"), recovery);

        // A valid file can still be opened and added back to the menu.
        fs.writeFileSync(first, '{"main.py":"print(2)"}');
        Object.assign(context, {
            isEmbed: false, dialog: { showOpenDialogSync: () => [first] },
            confirmProjectChange: async () => true, hotUpdate: async () => {},
            NotifyS() {}, statusLog() {}, $: () => ({ val() {} })
        });
        await run("openProject()");
        assert.equal(context.vFSTree["main.py"], "print(2)");
        assert.equal(run("projectFilePath"), first);
        assert.equal(recent[0].label, "first.mby");
    } finally {
        for (const file of [first, second]) if (fs.existsSync(file)) fs.unlinkSync(file);
        fs.rmdirSync(dir);
    }
}

checkRecentProjects().then(() => console.log("Recent project checks passed")).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
