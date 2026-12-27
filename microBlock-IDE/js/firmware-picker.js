// Electron 9 predates :focus-visible. Keep the focus cue for keyboard navigation.
document.addEventListener("DOMContentLoaded", () => {
    const dialog = document.getElementById("firmware-upgrade-dialog");
    dialog.addEventListener("pointerdown", () => dialog.classList.remove("keyboard-focus"), true);
    document.addEventListener("keydown", event => {
        if (event.key === "Tab" || dialog.contains(event.target)) dialog.classList.add("keyboard-focus");
    }, true);
});

// Both firmware dialogs use the original select's numeric value to choose the file.
function setFirmwareOptions(firmwares) {
    const select = document.getElementById("firmware-version-select");
    const picker = document.querySelector("#firmware-upgrade-dialog .firmware-picker");
    select.options.length = 0;
    picker.textContent = "";
    firmwares.forEach((firmware, index) => select.add(new Option(firmware.name, index)));
    if (!firmwares.length) return;

    const multiple = firmwares.length > 1;
    const field = document.createElement(multiple ? "button" : "div");
    field.className = "firmware-choice";
    field.innerHTML = '<i class="fas fa-microchip" aria-hidden="true"></i><span></span><i aria-hidden="true"></i>';
    const label = field.querySelector("span");
    label.textContent = select.selectedOptions[0].text;
    field.lastElementChild.className = multiple ? "fas fa-chevron-down" : "fas fa-check-circle";
    picker.appendChild(field);
    if (!multiple) return;

    const list = document.createElement("ul");
    list.id = "firmware-options";
    list.hidden = true;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Firmware versions");
    picker.appendChild(list);
    field.type = "button";
    field.setAttribute("role", "combobox");
    field.setAttribute("aria-label", "Firmware version");
    field.setAttribute("aria-controls", list.id);
    field.setAttribute("aria-expanded", "false");

    let active = select.selectedIndex;
    function highlight(index) {
        list.children[active].classList.remove("active");
        active = Math.max(0, Math.min(index, list.children.length - 1));
        const item = list.children[active];
        item.classList.add("active");
        field.setAttribute("aria-activedescendant", item.id);
        // Scroll the options only, leaving the dialog and its buttons in place.
        const top = item.offsetTop;
        const bottom = top + item.offsetHeight;
        if (top < list.scrollTop) list.scrollTop = top;
        else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    }

    function openList() {
        const rect = field.getBoundingClientRect();
        const below = window.innerHeight - rect.bottom;
        list.hidden = false;
        list.classList.toggle("above", below < list.offsetHeight + 12 && rect.top > below);
        field.setAttribute("aria-expanded", "true");
        field.focus({ preventScroll: true });
        highlight(select.selectedIndex);
    }

    function closeList() {
        list.hidden = true;
        field.setAttribute("aria-expanded", "false");
        field.removeAttribute("aria-activedescendant");
    }

    function choose(index) {
        closeList();
        if (select.selectedIndex === index) return;
        list.children[select.selectedIndex].setAttribute("aria-selected", "false");
        select.selectedIndex = index;
        list.children[index].setAttribute("aria-selected", "true");
        label.textContent = select.selectedOptions[0].text;
        select.dispatchEvent(new Event("change", { bubbles: true }));
    }

    Array.from(select.options).forEach((option, index) => {
        const item = document.createElement("li");
        item.id = "firmware-option-" + index;
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", String(option.selected));
        item.textContent = option.text;
        item.onclick = () => choose(index);
        list.appendChild(item);
    });

    // Keep focus on the combobox while clicking an option or scrolling the list.
    list.onmousedown = event => event.preventDefault();
    field.onclick = () => list.hidden ? openList() : closeList();
    field.onblur = closeList;
    field.onkeydown = event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key;
        if (list.hidden && key === "Escape") return;
        if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(key)) return;
        event.preventDefault();
        event.stopPropagation();
        if (key === "Escape") return closeList();
        if (list.hidden) return openList();
        if (key === "Enter" || key === " ") return choose(active);
        if (key === "Home") return highlight(0);
        if (key === "End") return highlight(list.children.length - 1);
        highlight(active + (key === "ArrowDown" ? 1 : -1));
    };
}
