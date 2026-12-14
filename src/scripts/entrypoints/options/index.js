import { ConsoleLogger } from '@scripts/services/logging';
import { SettingsService } from '@scripts/services/settings/settings.service';

// eslint-disable-next-line no-undef
const isDev = process.env.ENV === 'development';
const logger = new ConsoleLogger(isDev);
const settingsService = new SettingsService(logger);

let currentSettings;

void settingsService.getAll().then((settings) => {
    currentSettings = settings;
    onUserSettingsReceived(settings);
});

function qs$(a, b) {
    if (typeof a === 'string') {
        return document.querySelector(a);
    }
    if (a === null) { return null; }
    if (b === null) { return a; }
    return a.querySelector(b);
}

function qsa$(a, b) {
    if (typeof a === 'string') {
        return document.querySelectorAll(a);
    }
    if (a === null) { return []; }
    return a.querySelectorAll(b);
}

function onUserSettingsReceived(settings) {
    const checkboxes = qsa$('[data-setting-type="bool"]');
    const onCheckboxChange = (ev) => {
        const checkbox = ev.target;
        const name = checkbox.dataset.settingName || '';
        currentSettings[name] = checkbox.checked;

        synchronizeDOM();
    };
    for (const checkbox of checkboxes) {
        const name = checkbox.dataset.settingName || '';
        checkbox.checked = settings[name] === true;
        checkbox.addEventListener('change', onCheckboxChange);
    }

    const onValueChange = (ev) => {
        const input = ev.target;
        const name = input.dataset.settingName || '';
        currentSettings[name] = (input.type === 'range' || input.type === 'number')
            ? input.valueAsNumber
            : input.value;

        synchronizeDOM();
    };
    qsa$('[data-setting-type="value"]').forEach(function (elem) {
        elem.value = settings[elem.dataset.settingName];
        elem.addEventListener('change', onValueChange);
    });

    synchronizeDOM();
}

function synchronizeDOM() {
    // Show dependent rows only while their controlling setting is on:
    // a checked checkbox, or a select with any value other than 'none'.
    qsa$('[data-hidden-until]').forEach((elem) => {
        const name = elem.dataset.hiddenUntil;
        const control = document.querySelector(`input[data-setting-name="${name}"], select[data-setting-name="${name}"]`);
        const isOn = control instanceof HTMLSelectElement
            ? control.value !== 'none'
            : control.checked;
        if (isOn) {
            elem.classList.remove('hidden');
        } else {
            elem.classList.add('hidden');
        }
    });

    qsa$('input[type="range"]').forEach(function (elem) {
        const output = document.querySelector(`output[for="${elem.id}"`);
        if (output) {
            output.value = elem.value;
        }
    });
}

// Click "Save" -> store the extension's settings in chrome.storage.
document.getElementById('save').addEventListener('click', async () => {
    for (const [key, value] of Object.entries(currentSettings)) {
        await settingsService.set(key, value);
    }

    const save_button = document.getElementById('save');
    save_button.innerText = 'Saved! (Refreshing MH Page)';
    save_button.classList.remove('btn-primary');
    save_button.classList.add('btn-success');
    setTimeout(() => {
        save_button.innerText = 'Save';
        save_button.classList.remove('btn-success');
        save_button.classList.add('btn-primary');
    }, 2000);

    // Reload all open MH pages to apply these settings.
    void chrome.tabs.query(
        {url: ['*://www.mousehuntgame.com/*', '*://apps.facebook.com/mousehunt/*']},
        tabs => tabs.forEach(tab => chrome.tabs.reload(tab.id))
    );
});

// Echo the value of range controls to an output div.
qsa$('input[type="range"]').forEach(
    item => item.addEventListener('input', () => {
        const output = document.querySelector(`output[for="${item.id}"`);
        if (output) {
            output.value = item.value;
        }
    })
);

// Attach audio handler for the horn sound alert button.
// TODO: Update settings page to allow selecting a local file, rather than only choosing a remote URL.
qs$('#play_sound').addEventListener('click', () => {
    let file_path = document.querySelector('#custom_sound').value.trim();
    if (!file_path) {
        file_path = chrome.runtime.getURL('sounds/bell.mp3');
    }
    const mySound = new Audio(file_path);
    mySound.volume = document.getElementById('horn_volume').value / 100;
    mySound.play();
});
