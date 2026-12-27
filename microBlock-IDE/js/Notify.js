let NotifyS = (msg) => Notiflix.Notify.Success(msg, { clickToClose: true }); 
let NotifyI = (msg) => Notiflix.Notify.Info(msg, { clickToClose: true }); 
let NotifyW = (msg) => Notiflix.Notify.Warning(msg, { clickToClose: true }); 
let NotifyE = (msg) => Notiflix.Notify.Failure(msg, { clickToClose: true }); 
let NotifyConfirm = (msg, { title = 'Are you Confirm ?', ok = 'Yes', cancel = 'No', className } = {}) => {
    return new Promise(resolve => {
        // Notiflix reuses one wrapper. Never restyle a different, open prompt.
        if (className && document.getElementById("NotiflixConfirmWrap")) return resolve(false);
        Notiflix.Confirm.Show(title, msg, ok, cancel, () => resolve(true), () => resolve(false));
        if (className) document.getElementById("NotiflixConfirmWrap").classList.add(className);
    });
}

const confirmProjectChange = (title, ok) => NotifyConfirm(
    "Unsaved changes to the current project will be lost.",
    { title, ok, cancel: "Cancel", className: "project-confirm" }
);

// Tippy mounts on the body, outside the dialog's stacking context.
document.querySelectorAll('[data-tippy-content]').forEach(target => {
    const dialog = target.closest('.dialog');
    const layer = dialog && Number(getComputedStyle(dialog).zIndex);
    tippy(target, layer ? { zIndex: layer + 1 } : {});
});
