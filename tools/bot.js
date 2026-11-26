const fs = require('node:fs');
const path = require('node:path');
const { exec, execSync, execFile } = require('node:child_process');
const os = require('node:os');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);
const { readFileSync, existsSync } = require('fs-extra');
require('colors');
const TelegramBot = require('node-telegram-bot-api');
const dashboard = require('dashboard_framework');

const { keypress } = require('./keypress.js');

const { tg_token, osucharts, tg_bot_restart_after_error_ms, osusongs, messages_delay } = require('../data/config.js');
const { last_beatmap_path, error_log_path } = require('../misc/settings.js');

const no_bg_image = path.join(__dirname, '..', 'misc', 'PH67uu7hlg6Ax.png');

const bot = new TelegramBot(tg_token, { polling: true });

bot.on('polling_error', async (error) => {
    console.log('telegram no connection. restart');
    await new Promise(resolve => setTimeout(resolve, tg_bot_restart_after_error_ms));
    throw new Error('telegram no connection');
});

bot.on('message', (msg) => {
    bot.sendMessage(msg.chat.id, `иди на ${osucharts}`);
});;

async function sendMessage(text) {
	let res = null;
	try {
        res = await bot.sendMessage(osucharts, text);
    } catch (e) {
        console.log(' E ошибка сообщения'.red);
    }
	return res;
}

async function sendImage(image, caption){
    var photoMessage;
    try {
        photoMessage = await bot.sendPhoto(osucharts, image, { caption: caption, disable_notification: true });
    } catch (e) {
        console.log(' E нет бг'.red);
        photoMessage = await bot.sendPhoto(osucharts, no_bg_image, { caption: caption, disable_notification: true });
    }
    await new Promise(res=>setTimeout(res, messages_delay));
    return photoMessage;
}

async function bot_send_photo(chat_id, image_path, beatmapset_id){
    const command = `powershell ./bin/tg-photosend-param.ps1 
-BotToken '${tg_token}' 
-ChatId '${chat_id.replace('@','')}' 
-beatmapset_id '${beatmapset_id}'
-FilePath '${image_path}'`;
    console.log(command)
    return execSync(command);
}

async function sendImage_ps(image_path, beatmapset_id){
    var photoMessage;
    try {
        photoMessage = await bot_send_photo(osucharts,  path.join(__dirname, '..', image_path), beatmapset_id );
    } catch (e) {
        console.log(' E нет бг'.red);
        photoMessage = await bot_send_photo(osucharts, no_bg_image, beatmapset_id );
    }
    await new Promise(res=>setTimeout(res, messages_delay));
    return photoMessage;
}

async function sendAudio(url) {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'osu-preview-'));
    const oggPath = path.join(dir, 'preview.ogg');
    const mp3Path = path.join(dir, 'preview.mp3');
    const beatmapId = url.match(/\/preview\/(\d+)\.mp3/)?.[1];
    if (!beatmapId) throw new Error('Не удалось извлечь ID карты из ссылки');
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Не удалось скачать превью: HTTP ${response.status}`);
        }

        await fs.promises.writeFile(
            oggPath,
            Buffer.from(await response.arrayBuffer())
        );

        await execFileAsync('ffmpeg', [
            '-y', '-i', oggPath,
            '-vn', '-c:a', 'libmp3lame', '-q:a', '4',
            mp3Path
        ]);

        const message = await bot.sendAudio(
            osucharts,
            mp3Path,
            { disable_notification: true },
            { filename: `${beatmapId}.mp3`, contentType: 'audio/mpeg' }
        );

        await new Promise(resolve => setTimeout(resolve, messages_delay));
        return message;
    } catch (e) {
        console.log(' E не удалось отправить превью'.red, e.message);
        return false;
    } finally {
        await fs.promises.rm(dir, { recursive: true, force: true });
    }
}

async function sendOsz(beatmapset) {
    const {id, foldername, osz_filename, osz_file_buffer } = beatmapset;
    try {
        await bot.sendDocument(osucharts, osz_file_buffer, {disable_notification: true}, { contentType: 'x-osu-beatmap-archive', filename: osz_filename });
        fs.writeFileSync(last_beatmap_path, foldername, { encoding: 'utf-8' });
        await dashboard.change_status({name: 'action', status: 'waiting'});
        await new Promise(res=>setTimeout(res, messages_delay));
        return true;
    } catch (e) {
        console.log(' E невозможно отправить карту'.red, id);        
        const absolute_folder_path = beatmapset.absolute_path || path.join(osusongs, foldername);
        fs.mkdirSync(path.dirname(error_log_path), { recursive: true });

        fs.appendFileSync(error_log_path, `${absolute_folder_path}\n${e.toString()}\n` )


        exec(`explorer.exe "${absolute_folder_path}"`);
        
        await keypress('press any key')

        await new Promise(resolve => setTimeout(resolve, tg_bot_restart_after_error_ms));
        return false;
    }
    
}

async function send_osz_ps(beatmapset) {
    const {id, foldername, osz_filename, osz_file_buffer } = beatmapset;
    try {
        await bot.sendDocument(osucharts, osz_file_buffer, {disable_notification: true}, { contentType: 'x-osu-beatmap-archive', filename: osz_filename });
        fs.writeFileSync(last_beatmap_path, foldername, { encoding: 'utf-8' });
        await dashboard.change_status({name: 'action', status: 'waiting'});
        await new Promise(res=>setTimeout(res, messages_delay));
        return true;
    } catch (e) {
        console.log(' E невозможно отправить карту'.red, id);        
        const absolute_folder_path = beatmapset.absolute_path || path.join(osusongs, foldername);
        fs.mkdirSync(path.dirname(error_log_path), { recursive: true });

        fs.appendFileSync(error_log_path, `${absolute_folder_path}\n${e.toString()}\n` )


        exec(`explorer.exe "${absolute_folder_path}"`);
        
        await keypress('press any key')

        await new Promise(resolve => setTimeout(resolve, tg_bot_restart_after_error_ms));
        return false;
    }
}

exports.sendImage = sendImage;
exports.sendAudio = sendAudio;
exports.sendOsz = sendOsz;
exports.send_osz_ps = send_osz_ps;
exports.sendMessage = sendMessage;
exports.sendImage_ps = sendImage_ps;