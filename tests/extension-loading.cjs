const {app, BrowserWindow, session, protocol} = require('electron');
const fs = require('fs');
const path = require('path');
const repoRoot = path.resolve(__dirname, '..');
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';
app.disableHardwareAcceleration();
if (process.platform === 'linux') app.commandLine.appendSwitch('no-sandbox');
const finish = (result, exitCode) => {
    const output = JSON.stringify(result, null, 2);
    console.log(output);
    if (process.env.MICROBLOCK_TEST_REPORT) fs.writeFileSync(process.env.MICROBLOCK_TEST_REPORT, output);
    app.exit(exitCode);
};
protocol.registerSchemesAsPrivileged([{scheme:'microblock', privileges:{standard:true, secure:true, supportFetchAPI:true, corsEnabled:true}}]);
app.whenReady().then(async () => {
    const partition = 'extension-owner-recheck-' + Date.now();
    const ses = session.fromPartition(partition);
    // In-memory storage and blocked network keep the user's project, native
    // extensions, serial devices, and saved settings untouched by these tests.
    ses.protocol.registerFileProtocol('microblock', (request, callback) => callback({path:path.join(repoRoot, 'microBlock-IDE', decodeURIComponent(request.url.substr(13)))}));
    ses.webRequest.onBeforeRequest({urls:['http://*/*', 'https://*/*']}, (details, callback) => callback({cancel:true}));
    // Use a hidden window. Electron 9 can crash on Windows when exiting while
    // an offscreen frame is being painted following a flyout update.
    const win = new BrowserWindow({show:false, width:1200, height:800, webPreferences:{partition, nodeIntegration:false, backgroundThrottling:false}});
    win.webContents.setUserAgent('microBlock extension regression Chromium/83.0');
    const logs = [];
    win.webContents.on('console-message', (event, level, message) => { if (level >= 2) logs.push(message); });
    try {
        await win.loadURL('microblock://./index.html');
        await new Promise(resolve => setTimeout(resolve, 2500));
        const report = await win.webContents.executeJavaScript(`(async () => {
            const checks = [];
            const check = (name, ok) => { checks.push({name,ok:!!ok}); if (!ok) throw Error(name); };
            const flyout = blocklyWorkspace.getFlyout();
            const tooltip = Blockly.Tooltip.getDiv();
            const renderTooltip = target => {
                tooltip.textContent = '';
                Blockly.Tooltip.getCustomTooltip()(tooltip, target);
            };
            const highlighted = () => flyout.getWorkspace().getTopBlocks(false)
                .filter(block => block.getSvgRoot().classList.contains('toolbox-link-target'));
            const headings = () => Array.from(flyout.getWorkspace().getCanvas().querySelectorAll('.blocklyFlyoutLabel'));
            const titles = () => headings().map(label => label.textContent).join('|');
            const zoomIs = percent => $('#workspace-actual-size').text() === percent + '%'
                && Math.abs(blocklyWorkspace.scale - 1.1 * percent / 100) < 1e-6;
            check('The larger default block size represents 100% zoom', zoomIs(100));
            zoomWorkspaceByFivePercent(1);
            check('Wheel zoom advances five percentage points', zoomIs(105));
            zoomWorkspaceByFivePercent(-1);
            check('Wheel zoom returns to the larger default size', zoomIs(100));
            const put = (id, name, types, source) => {
                fs.write('/extension/' + id + '/extension.js', JSON.stringify({name, color:'#345678', blocks:types}));
                fs.write('/extension/' + id + '/blocks/defs.JS', source);
            };
            const blockSource = (type, label) => 'Blockly.Blocks[' + JSON.stringify(type) + '] = {init:function(){this.appendDummyInput().appendField(' + JSON.stringify(label) + ');this.setColour(200);this.setPreviousStatement(true);this.setNextStatement(true)}};';
            const legacySource = (type, label) => 'Blockly.Python[' + JSON.stringify(type) + '] = function(){return ' + JSON.stringify(label) + '+String.fromCharCode(10)};';
            const code = type => Blockly.Python.forBlock[type]({});
            const baseDefinition = Blockly.Blocks.math_number;
            const baseGenerator = Blockly.Python.forBlock.math_number;
            put('audit-owner-a', 'Owner A', ['audit_owned'], blockSource('audit_owned','Owned') + legacySource('audit_owned','first'));
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Legacy extension visible after owned reload', !!Blockly.Blocks.audit_owned && code('audit_owned').trim() === 'first');
            const category = () => blocklyWorkspace.getToolbox().getToolboxItems().find(item => item.getName() === 'Owner A');
            blocklyWorkspace.getToolbox().setSelectedItem(category());
            check('Actual flyout displays owned block', blocklyWorkspace.getFlyout().getWorkspace().getTopBlocks(false).some(block => block.type === 'audit_owned'));
            check('An unlabeled extension starts with its name', titles() === 'Owner A');
            check('Flyout and workspace use the same block scale', flyout.getWorkspace().scale === blocklyWorkspace.scale);
            const owned = blocklyWorkspace.newBlock('audit_owned');
            check('Blocks without help show the extension name', owned.getTooltip() === 'Owner A');
            let help = 'First';
            owned.setTooltip(() => help);
            check('Later tooltip callbacks retain their text', owned.getTooltip() === 'Owner A\\nFirst');
            help = 'Second';
            check('Tooltip text is resolved at hover time', owned.getTooltip() === 'Owner A\\nSecond');
            owned.setTooltip('Owner A\\nExisting help');
            check('A built-in heading is not duplicated', owned.getTooltip() === 'Owner A\\nExisting help');
            owned.setTooltip(() => undefined);
            check('Missing help text still shows the category', owned.getTooltip() === 'Owner A');
            owned.dispose(false);
            fs.write('/extension/audit-owner-a/blocks/generator.js', 'Blockly.Blocks.audit_owned.xml = ' + JSON.stringify('<block type="audit_owned"></block>') + '; Blockly.Python.audit_owned = function(){return "second"+String.fromCharCode(10)};');
            put('audit-owner-b', 'Owner B', ['audit_owned'], 'Blockly.Blocks.audit_owned.xml = ' + JSON.stringify('<block type="audit_owned" gap="30"></block>') + '; Blockly.Python.audit_owned = function(){return "last"+String.fromCharCode(10)};');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Multiple legacy overrides retain last extension handler', code('audit_owned').trim() === 'last');
            const ambiguous = blocklyWorkspace.newBlock('audit_owned');
            renderTooltip(ambiguous);
            const links = Array.from(tooltip.querySelectorAll('button.toolbox-link'));
            check('Ambiguous workspace blocks offer both extension links', links.length === 2);
            const chosen = links.find(link => link.textContent === 'Owner B');
            chosen.click();
            check('The chosen extension opens and identifies its own block',
                blocklyWorkspace.getToolbox().getSelectedItem().getName() === 'Owner B'
                && highlighted()[0]?.type === 'audit_owned');
            ambiguous.dispose(false);
            check('In-place block decoration applied', Blockly.Blocks.audit_owned.xml.includes('gap'));
            const keys = previousExtensionRegistrations.map(record => [record.registry,record.key]);
            check('Ownership records coalesce multiple writes per key', keys.every(([registry,key],index) => keys.findIndex(([other,otherKey]) => registry === other && key === otherKey) === index));
            fs.remove('/extension/audit-owner-b');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Removing overriding extension exposes remaining version', code('audit_owned').trim() === 'second' && !Blockly.Blocks.audit_owned.xml.includes('gap'));
            fs.remove('/extension/audit-owner-a');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Removed extension block definition cleaned', !Object.prototype.hasOwnProperty.call(Blockly.Blocks,'audit_owned'));
            check('Removed legacy and modern generators cleaned', !Blockly.Python.audit_owned && !Blockly.Python.forBlock.audit_owned);
            await runJavaScript(blockSource('audit_owned','Unrelated'), 'unrelated.js');
            check('Removed legacy handler cannot resurrect on later definition', !Blockly.Python.forBlock.audit_owned);
            delete Blockly.Blocks.audit_owned;
            put('audit-core', 'Core Override', ['math_number'], 'Blockly.Blocks.math_number = {init:function(){this.appendDummyInput().appendField("override")}}; Blockly.Python.math_number = function(){return ["123",0]};');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Extension overrides core definition', Blockly.Blocks.math_number !== baseDefinition);
            fs.remove('/extension/audit-core');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Uninstall restores exact core definition and generator', Blockly.Blocks.math_number === baseDefinition && Blockly.Python.forBlock.math_number === baseGenerator);
            put('audit-partial', 'Partial', ['audit_partial'], blockSource('audit_partial','Partial') + legacySource('audit_partial','partial') + 'throw Error("intentional partial load")');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Valid partial registrations survive runtime error', !!Blockly.Blocks.audit_partial && code('audit_partial').trim() === 'partial');
            fs.remove('/extension/audit-partial');
            await updataWorkspaceAndCategoryFromvFS(true);
            check('Partial failed registrations removable', !Blockly.Blocks.audit_partial && !Blockly.Python.audit_partial && !Blockly.Python.forBlock.audit_partial);
            put('audit-callback', 'Callback Entries', [], blockSource('audit_callback','Callback') + legacySource('audit_callback','callback'));
            fs.write('/extension/audit-callback/extension.js', '({name:"Callback Entries",color:200,blocks:function(){const good=document.createElement("block");good.setAttribute("type","audit_callback");return [null,document.createElement("block"),good,{},good.cloneNode(true)]}})');
            await updataWorkspaceAndCategoryFromvFS(true);
            const callbackCategory = blocklyWorkspace.getToolbox().getToolboxItems().find(item => item.getName() === 'Callback Entries');
            blocklyWorkspace.getToolbox().clearSelection(); blocklyWorkspace.getToolbox().setSelectedItem(callbackCategory);
            check('Invalid callback serialization cannot discard later siblings', blocklyWorkspace.getFlyout().getWorkspace().getTopBlocks(false).filter(block => block.type === 'audit_callback').length === 2);
            fs.remove('/extension/audit-callback');
            const oldFetch = window.fetch;
            const synthetic = id => ({id,name:id,level:[{name:'Test',blocks:[{name:'Synthetic',color:200,icon:'/favicon.png',
                blocks:[{xml:'<label text="'+id+'"/>'},'audit_board_shared',
                    {xml:'<label text="Unavailable"/><sep gap="10"/><block type="audit_unsupported"/>'}]}]}],script:['board.js'],blocks:[],css:[],autoCompletion:[]});
            boards.push(synthetic('audit-board-a'),synthetic('audit-board-b'));
            window.auditBoardLoads = [];
            window.fetch = async (url,...args) => {
                const match = String(url).match(/boards\\/(audit-board-[ab])\\/board.js/);
                if (!match) return oldFetch(url,...args);
                await new Promise(resolve => setTimeout(resolve, match[1].endsWith('a') ? 60 : 5));
                return {status:200,text:async () => 'window.auditBoardLoads.push(' + JSON.stringify(match[1]) + ');' + blockSource('audit_board_shared',match[1]) + legacySource('audit_board_shared',match[1])};
            };
            try {
                boardId='audit-board-a';levelName='Test'; const first = loadBoard();
                await new Promise(resolve => setTimeout(resolve,20));
                boardId='audit-board-b';levelName='Test'; const second = loadBoard();
                await Promise.all([first,second]);
                check('Overlapping board loads finish with latest generator', code('audit_board_shared').trim() === 'audit-board-b');
                check('Board status matches latest queued request', $('#board-name').text() === 'audit-board-b');
                blocklyWorkspace.getToolbox().setSelectedItem(blocklyWorkspace.getToolbox().getToolboxItems()[0]);
                check('Filtering the last block removes its empty heading', titles() === 'audit-board-b');
                const shared = blocklyWorkspace.newBlock('audit_board_shared');
                check('Latest board determines the workspace heading', shared.getTooltip() === 'Synthetic › audit-board-b');
                put('audit-board-override','Board Override',['audit_board_shared'],legacySource('audit_board_shared','extension wins'));
                await updataWorkspaceAndCategoryFromvFS(true);
                check('Extension overlays current board generator', code('audit_board_shared').trim() === 'extension wins');
                boardId='audit-board-a';levelName='Test'; await loadBoard();
                check('Board switch reloads extension overlay', code('audit_board_shared').trim() === 'extension wins');
                fs.remove('/extension/audit-board-override'); await updataWorkspaceAndCategoryFromvFS(true);
                check('Removing extension restores new board, not old board', code('audit_board_shared').trim() === 'audit-board-a');
                check('Existing block follows board switches and extension removal', shared.getTooltip() === 'Synthetic › audit-board-a');
                shared.dispose(false);
                const realBoard = boards.find(board => board.id === 'openbit');
                boardId=realBoard.id;levelName=realBoard.level[0].name;await loadBoard();
                check('Leaving synthetic board cleans raw and modern board handlers', !Blockly.Blocks.audit_board_shared && !Blockly.Python.audit_board_shared && !Blockly.Python.forBlock.audit_board_shared);
                check('Actual OpenBIT categories survive new loader', blocklyWorkspace.getToolbox().getToolboxItems().some(item => item.getName() === 'Display'));
                const display = blocklyWorkspace.getToolbox().getToolboxItems().find(item => item.getName() === 'Display');
                blocklyWorkspace.getToolbox().setSelectedItem(display);
                check('Actual OpenBIT flyout contains multiple blocks', blocklyWorkspace.getFlyout().getWorkspace().getTopBlocks(false).length > 1);
                const toolbox = blocklyWorkspace.getToolbox();
                check('An unlabeled first group keeps later sections', titles() === 'Display|Color');
                const [displayHeading, colorHeading] = headings();
                const bar = label => label.querySelector('.blocklyFlyoutLabelBackground');
                const text = getComputedStyle(displayHeading.querySelector('.blocklyFlyoutLabelText'));
                check('Section titles use the compact style', text.fontSize === '17px' && text.fontWeight === '700'
                    && getComputedStyle(bar(displayHeading)).width === '4px' && getComputedStyle(bar(displayHeading)).opacity === '1');
                const blocks = flyout.getWorkspace().getTopBlocks(true);
                const colorIndex = blocks.findIndex(block => block.type === 'colour_picker');
                const matchesBlock = (label, block) => getComputedStyle(bar(label)).fill
                    === getComputedStyle(block.getSvgRoot().querySelector('.blocklyPath')).fill;
                check('Each heading matches its first block', matchesBlock(displayHeading, blocks[0]) && matchesBlock(colorHeading, blocks[colorIndex]));
                const y = block => block.getRelativeToSurfaceXY().y;
                const bottom = block => y(block) + block.getHeightWidth().height;
                const top = label => label.transform.baseVal.getItem(0).matrix.f;
                check('Flyout gaps separate titles, blocks and sections',
                    y(blocks[0]) - top(displayHeading) - bar(displayHeading).getBBox().height === 10
                    && y(blocks[1]) - bottom(blocks[0]) === 12
                    && top(colorHeading) - bottom(blocks[colorIndex - 1]) === 24);
                toolbox.setSelectedItem(toolbox.getToolboxItems().find(item => item.getName() === 'Operators'));
                check('Existing headings do not get a second title', titles() === 'Math|Logic|Text');
                renderTooltip(flyout.getWorkspace().getBlocksByType('math_random_int', false)[0]);
                const source = tooltip.firstElementChild;
                check('The tooltip source is bold with a filled triangle', source.textContent === 'Operators ▶ Math'
                    && getComputedStyle(source).fontWeight === '700' && getComputedStyle(source).display === 'block');
                check('Flyout tooltips keep plain headings', !tooltip.querySelector('button'));
                check('The tooltip description retains its text and normal weight',
                    Array.from(tooltip.children).slice(1).map(row => row.textContent).join(' ') === Blockly.Msg.MATH_RANDOM_INT_TOOLTIP
                    && getComputedStyle(tooltip.lastElementChild).fontWeight === '400');
                renderTooltip({tooltip: 'Plain › help <b>text</b>'});
                check('Unrelated tooltips remain plain text', tooltip.textContent === 'Plain › help <b>text</b>'
                    && !tooltip.querySelector('strong, b'));
                tooltip.textContent = '';
                const comparisons = flyout.getWorkspace().getTopBlocks(true).filter(block => block.type === 'logic_compare');
                const fromText = comparisons[comparisons.length - 1];
                check('One type can appear under different headers', comparisons[0].getTooltip().startsWith('Operators › Logic')
                    && fromText.getTooltip().startsWith('Operators › Text'));
                const copy = flyout.createBlock(fromText);
                check('A drag retains the selected section', copy.getTooltip().startsWith('Operators › Text'));
                const restored = Blockly.Xml.domToBlock(Blockly.Xml.blockToDom(copy, true), blocklyWorkspace);
                check('A restored text comparison retains its section', restored.getTooltip().startsWith('Operators › Text'));
                check('Inline shadows do not repeat the category', restored.getInputTargetBlock('B').getTooltip().split('Operators › Text').length === 2);
                const program = () => Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(blocklyWorkspace));
                const beforeLink = program();
                toolbox.clearSelection();
                renderTooltip(restored);
                const textLink = tooltip.querySelector('button.toolbox-link');
                check('The restored block links to its own section', textLink?.textContent === 'Operators ▶ Text');
                textLink.click();
                const target = highlighted()[0];
                check('Link reveals Text rather than Logic and dismisses the tooltip',
                    target?.type === 'logic_compare' && target.getTooltip().startsWith('Operators › Text')
                    && !tooltip.firstChild);
                const bounds = target.getSvgRoot().getBoundingClientRect();
                const viewport = blocklyWorkspace.getParentSvg().getBoundingClientRect();
                check('A distant target is scrolled into view', bounds.top >= viewport.top && bounds.bottom <= viewport.bottom);
                renderTooltip(restored.getInputTargetBlock('B'));
                tooltip.querySelector('button.toolbox-link').click();
                check('A shadow links to its parent without toggling the category closed',
                    flyout.isVisible() && highlighted().length === 1 && highlighted()[0] === target);
                const outline = target.getSvgRoot().querySelector('.toolbox-link-outline');
                const [outer, inner] = outline.children;
                check('The white outer and red inner strokes follow the block without intercepting clicks',
                    getComputedStyle(outer).stroke === 'rgb(255, 255, 255)'
                    && getComputedStyle(inner).stroke === 'rgb(237, 28, 36)'
                    && +outer.getAttribute('stroke-width') > +inner.getAttribute('stroke-width')
                    && inner.getAttribute('d') === target.getSvgRoot().querySelector('.blocklyPath').getAttribute('d')
                    && getComputedStyle(inner).pointerEvents === 'none');
                const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true });
                document.body.dispatchEvent(press);
                check('The first press skips the flash and still reaches the editor',
                    !press.defaultPrevented && !outline.isConnected && !highlighted().length);
                check('Navigating to a block preserves the program', program() === beforeLink);
                restored.dispose(false);
                copy.dispose(false);
                const wait = blocklyWorkspace.newBlock('controls_wait');
                const value = blocklyWorkspace.newBlock('math_number');
                wait.getInput('time').connection.connect(value.outputConnection);
                check('An inline number keeps its own category without the parent heading',
                    value.getTooltip().startsWith('Operators › Math') && !value.getTooltip().includes('Control'));
                wait.dispose(false);
                const pressed = blocklyWorkspace.newBlock('switch_is_press');
                renderTooltip(pressed);
                const switchLink = tooltip.querySelector('button.toolbox-link');
                check('Switch links to the Input section', switchLink?.textContent === 'Input ▶ Switch');
                // Blockly changes the inline display when the pointer leaves the block.
                tooltip.style.display = 'block';
                tooltip.style.display = 'none';
                await Promise.resolve();
                check('Link stays reachable across the pointer gap', getComputedStyle(tooltip).display === 'block');
                tooltip.dispatchEvent(new PointerEvent('pointerenter'));
                await new Promise(resolve => setTimeout(resolve, 400));
                check('The link stays visible while hovered', getComputedStyle(tooltip).display === 'block');
                switchLink.click();
                check('Switch opens Input and highlights only the matching block',
                    toolbox.getSelectedItem().getName() === 'Input' && highlighted().length === 1
                    && highlighted()[0].type === pressed.type && getComputedStyle(tooltip).display === 'none');
                const flash = highlighted()[0].getSvgRoot().querySelector('.toolbox-link-outline');
                const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
                check('The outline flashes twice unless reduced motion is enabled',
                    getComputedStyle(flash).animationIterationCount === (reduced ? '1' : '2'));
                flash.dispatchEvent(new AnimationEvent('animationend'));
                check('The outline clears at the end of the animation', !flash.isConnected && !highlighted().length);
                renderTooltip(pressed);
                tooltip.style.display = 'block';
                await Promise.resolve();
                tooltip.style.display = 'none';
                await new Promise(resolve => setTimeout(resolve, 400));
                check('Previous clicks do not pin the next tooltip', getComputedStyle(tooltip).display === 'none');
                pressed.dispose(false);
                for (const [type, title] of [['variables_get','Variables'], ['procedures_defnoreturn','Function']]) {
                    const dynamic = blocklyWorkspace.newBlock(type);
                    check('Dynamic category before opening ' + title, dynamic.getTooltip().split('\\n')[0] === title);
                    dynamic.dispose(false);
                    toolbox.setSelectedItem(toolbox.getToolboxItems().find(item => item.getName() === title));
                    check('Dynamic flyout has one heading for ' + title, titles() === title);
                    if (title === 'Variables') {
                        check('Variable creation button remains available', !!flyout.getWorkspace().getCanvas().querySelector('.blocklyFlyoutButton'));
                    }
                }
            } finally { window.fetch = oldFetch; }
            check('Workspace resizes restored after all scenarios', blocklyWorkspace.getFlyout().getWorkspace().resizesEnabled);
            return {checks};
        })().catch(error => ({error:error.stack}))`);
        finish({report, logs:report.error ? logs : []}, report.error ? 1 : 0);
    } catch (error) {
        finish({error:error.stack,logs}, 1);
    }
});
