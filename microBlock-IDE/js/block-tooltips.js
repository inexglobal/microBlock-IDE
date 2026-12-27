// Index the toolbox that the current board, level and extensions actually expose.
// Do not write category metadata to project XML or replace block definitions.
const blockCategoryTooltips = (() => {
    const paths = new Map();
    const origins = new WeakMap();
    let highlightOutline;
    const dynamicTypes = {
        VARIABLE: ["variables_get", "variables_set", "math_change"],
        VARIABLE_DYNAMIC: ["variables_get_dynamic", "variables_set_dynamic"],
        PROCEDURE: ["procedures_defnoreturn", "procedures_defreturn", "procedures_ifreturn",
            "procedures_callnoreturn", "procedures_callreturn"]
    };

    function section(name) {
        let group = "";
        let path = name;
        return {
            label(text, classes = "") {
                // A group heading such as iBIT's Basic/Advanced can span several labels.
                if (/(^|[\s-])group-label(\s|$)/.test(classes)) group = text;
                else if (!/(^|[\s-])subgroup-label(\s|$)/.test(classes)) group = "";
                path = [name, group, text].filter((part, i, parts) => part && part !== parts[i - 1]).join(" › ");
            },
            add(type, entry) {
                if (!type || !path) return;
                if (!paths.has(type)) paths.set(type, new Map());
                const choices = paths.get(type);
                if (!choices.has(path)) choices.set(path, []);
                if (entry) {
                    const inputs = Array.from(entry.children)
                        .filter(node => node.localName === "value" || node.localName === "statement")
                        .map(node => [node.getAttribute("name"), node.firstElementChild?.getAttribute("type")])
                        .filter(([name, type]) => name && type);
                    if (inputs.length) choices.get(path).push(inputs);
                }
                return path;
            }
        };
    }

    function update(toolbox) {
        dismissLink(Blockly.Tooltip.getDiv());
        clearHighlight();
        paths.clear();
        const nested = new Map();
        for (const category of toolbox.children) {
            const name = category.getAttribute("name");
            if (!name) continue;
            const current = section(name);
            // These flyouts can be empty until the first variable/function is created.
            const custom = category.getAttribute("custom");
            if (Object.prototype.hasOwnProperty.call(dynamicTypes, custom)) {
                for (const type of dynamicTypes[custom]) current.add(type);
            }
            if (name === "Control") {
                // Arduino adds these directly to the initial program.
                current.add("controls_on_start");
                current.add("controls_forever_no_connect");
            }
            // Some blocks (such as a musical note) exist only inside a sample.
            // Use its category only when the block has no entry of its own.
            for (const entry of category.children) {
                if (entry.localName === "label") {
                    current.label(entry.getAttribute("text"), entry.getAttribute("web-class"));
                } else if (entry.localName === "block") {
                    const type = entry.getAttribute("type");
                    const path = current.add(type, entry);
                    for (const child of entry.querySelectorAll("block, shadow")) {
                        nested.set(child.getAttribute("type"), path);
                    }
                }
            }
        }
        for (const [child, path] of nested) {
            if (!paths.has(child)) section(path).add(child);
        }
    }

    function trackFlyout(workspace) {
        const flyout = workspace.getFlyout();
        if (!flyout) return;
        enableLinkHover(Blockly.Tooltip.getDiv());
        // A block type can appear in several sections. Use the live order,
        // including callback entries and blocks recycled by Blockly.
        const createInfo = flyout.createFlyoutInfo;
        flyout.createFlyoutInfo = function(entries) {
            clearHighlight();
            const info = createInfo.call(this, entries);
            const name = workspace.getToolbox()?.getSelectedItem()?.getName();
            if (!name) return info;
            const current = section(name);
            for (const {button, block} of info.contents) {
                if (button?.isLabel()) current.label(button.getButtonText(), button.cssClass);
                if (block) origins.set(block, current.add(block.type));
            }
            return info;
        };
        const place = flyout.placeNewBlock;
        flyout.placeNewBlock = function(source) {
            const copy = place.call(this, source);
            if (copy && origins.has(source)) origins.set(copy, origins.get(source));
            return copy;
        };
    }

    function sourceBlock(block) {
        while (block.isShadow() && block.getParent()) block = block.getParent();
        return block;
    }

    function pathFor(block) {
        block = sourceBlock(block);
        const choices = paths.get(block.type);
        if (!choices) return "";
        const origin = origins.get(block);
        if (choices.has(origin)) return origin;
        if (choices.size === 1) return choices.keys().next().value;
        // Saved projects have no drag history. Use the template inputs to
        // distinguish e.g. text and numeric comparisons, or list both paths.
        const matches = [];
        for (const [path, examples] of choices) {
            if (examples.some(inputs => inputs.every(([name, type]) => {
                const input = block.getInput(name)?.connection;
                return (input?.getShadowDom()?.getAttribute("type") || input?.targetBlock()?.type) === type;
            }))) matches.push(path);
        }
        return (matches.length ? matches : [...choices.keys()]).join("\n");
    }

    function clearHighlight() {
        if (!highlightOutline) return;
        highlightOutline.parentNode?.classList.remove("toolbox-link-target");
        highlightOutline.remove();
        highlightOutline = null;
    }

    function flashBlock(block) {
        const root = block.getSvgRoot();
        const path = root.querySelector(":scope > .blocklyPath");
        if (!path) return;

        // The block fill masks the inner half of each stroke, leaving red
        // against the block and white around it, even on shaped connectors.
        const outline = Blockly.utils.dom.createSvgElement("g", {
            "class": "toolbox-link-outline", "aria-hidden": "true",
            "pointer-events": "none", fill: "none", "stroke-linejoin": "round"
        });
        if (path.hasAttribute("transform")) outline.setAttribute("transform", path.getAttribute("transform"));
        for (const [stroke, width] of [["#fff", 10], ["#ed1c24", 6]]) {
            Blockly.utils.dom.createSvgElement("path", {
                d: path.getAttribute("d"), stroke, "stroke-width": width, "vector-effect": "non-scaling-stroke"
            }, outline);
        }
        highlightOutline = outline;
        const finish = () => {
            if (highlightOutline === outline) clearHighlight();
        };
        outline.addEventListener("animationend", finish);
        outline.addEventListener("animationcancel", finish);
        root.classList.add("toolbox-link-target");
        path.before(outline);
    }

    function revealBlock(source, category, path) {
        const toolbox = source.workspace.getToolbox();
        const flyout = toolbox.getFlyout();
        // Selecting the current category a second time would close it.
        if (toolbox.getSelectedItem() !== category) toolbox.setSelectedItem(category);
        else if (!flyout.isVisible()) toolbox.refreshSelection();
        category.getDiv()?.scrollIntoView({ block: "nearest" });

        const workspace = flyout.getWorkspace();
        const entries = workspace.getTopBlocks(false).filter(block => origins.get(block) === path);
        const matches = entries.filter(block => block.type === source.type);
        // Dynamic categories can contain a separate entry per variable or function.
        const match = matches.find(block => block.getFieldValue("VAR") === source.getFieldValue("VAR")
            && block.getProcedureCall?.() === source.getProcedureCall?.()) || matches[0]
            || entries.find(block => block.getDescendants(false).some(child => child.type === source.type));
        clearHighlight();
        if (!match) return;

        const { scrollTop, viewHeight } = workspace.getMetrics();
        const center = match.getRelativeToSurfaceXY().y + match.getHeightWidth().height / 2;
        workspace.scrollbar.setY(Math.max(0, center * workspace.scale - scrollTop - viewHeight / 2));

        flashBlock(match);
    }

    // Blockly hides its tooltip as soon as the pointer leaves the block.
    // Keep only interactive tooltips available while crossing the small gap.
    function enableLinkHover(container) {
        let timer;
        // Electron 9 can keep :hover on the hidden tooltip after a click.
        let pointerInside = false;
        const release = () => {
            clearTimeout(timer);
            pointerInside = false;
            container.classList.remove("toolbox-link-hover");
        };
        new MutationObserver(() => {
            if (container.style.display !== "none" || !container.querySelector(".toolbox-link")) {
                release();
                return;
            }
            container.classList.add("toolbox-link-hover");
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (!pointerInside && !container.matches(":focus-within")) release();
            }, 300);
        }).observe(container, { attributes: true, attributeFilter: ["style"] });
        container.addEventListener("pointerenter", () => { pointerInside = true; });
        container.addEventListener("pointerleave", () => {
            pointerInside = false;
            if (!container.matches(":focus-within")) release();
        });
        container.addEventListener("focusout", event => {
            if (!container.contains(event.relatedTarget) && !pointerInside) release();
        });
        document.addEventListener("pointerdown", event => {
            clearHighlight();
            if (!container.contains(event.target)) dismissLink(container);
        }, true);
        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                clearHighlight();
                dismissLink(container);
            }
        });
    }

    function dismissLink(container) {
        if (!container?.querySelector(".toolbox-link")) return;
        container.classList.remove("toolbox-link-hover");
        container.textContent = "";
        Blockly.Tooltip.hide();
    }

    // Keep the plain-text path intact for inherited tooltips and extensions.
    // Only the visible category lines get the bold title and triangle separator.
    Blockly.Tooltip.setCustomTooltip((container, target) => {
        let text = Blockly.Tooltip.getTooltipOfObject(target);
        const path = target instanceof Blockly.Block ? pathFor(target) : "";
        const appendLines = (value, tag) => {
            for (const line of Blockly.utils.string.wrap(value, Blockly.Tooltip.LIMIT).split("\n")) {
                const row = document.createElement(tag);
                row.textContent = line;
                container.appendChild(row);
            }
        };
        if (path && (text === path || text.startsWith(path + "\n"))) {
            const source = sourceBlock(target);
            const toolbox = !source.isInFlyout && source.workspace.getToolbox?.();
            for (const entry of path.split("\n")) {
                const label = entry.replace(/ › /g, " ▶ ");
                const name = entry.split(" › ")[0];
                const category = toolbox && toolbox.getToolboxItems().find(item => item.getName() === name);
                if (!category) {
                    appendLines(label, "strong");
                    continue;
                }
                const link = document.createElement("button");
                link.type = "button";
                link.className = "toolbox-link";
                link.textContent = label;
                link.setAttribute("aria-label", "Show block in " + label);
                link.addEventListener("click", () => {
                    dismissLink(container);
                    revealBlock(source, category, entry);
                });
                container.appendChild(link);
            }
            text = text.slice(path.length + 1);
        }
        if (text) appendLines(text, "div");
    });

    // Blockly checks .tooltip before calling its renderer, so even blocks
    // without help text need a tooltip. Read the category and help lazily to
    // follow board switches, field-dependent text and later setTooltip calls.
    const createBlock = Blockly.WorkspaceSvg.prototype.newBlock;
    Blockly.WorkspaceSvg.prototype.newBlock = function(...args) {
        const block = createBlock.apply(this, args);
        if (this.isMutator) return block;
        let original = block.tooltip;
        const describe = () => {
            const path = pathFor(block);
            let help = "";
            try {
                help = Blockly.Tooltip.getTooltipOfObject({tooltip: original}).trim();
            } catch (error) {
                // Some legacy callbacks return undefined before a field is selected.
            }
            if (help === path) help = "";
            if (help.startsWith(path + "\n")) return help;
            // Inline number/text blocks may receive their parent's decorated
            // tooltip from Blockly. Keep the help, but only one category.
            const parent = block.getParent();
            if (parent && !block.isShadow()) {
                const inherited = pathFor(parent);
                if (inherited && (help === inherited || help.startsWith(inherited + "\n"))) {
                    help = help.slice(inherited.length).trimStart();
                }
            }
            if (!help) help = defaultBlockDescription(block);
            return [path, help].filter(Boolean).join("\n");
        };
        Object.defineProperty(block, "tooltip", {
            configurable: true,
            enumerable: true,
            get: () => (paths.has(block.type) || (block.isShadow() && block.getParent()))
                ? describe : original || defaultBlockDescription(block),
            set: value => { original = value; }
        });
        return block;
    };

    return { update, trackFlyout };
})();
