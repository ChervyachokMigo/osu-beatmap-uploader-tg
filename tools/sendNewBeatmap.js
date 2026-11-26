const dashboard = require('dashboard_framework');
const path = require('path');


const { makeCaption } = require("./makeCaption.js");
const { sendImage, sendAudio, sendOsz, sendImage_ps, send_osz_ps } = require("./bot.js");
const { Megabyte } = require('../misc/consts.js');
const { readFileSync, existsSync, statSync } = require('fs-extra');

require('colors');

let send_time = {};

const send_time_end = (filesize) => {
    send_time.end = (new Date()).getTime();
    send_time.result = send_time.end - send_time.start;
    console.log(` sended for ${ (filesize / (send_time.result / 1000)).toFixed(2) } MB/Sec`);
}

async function sendNewBeatmap(beatmapset) {

    const {id, osz_filename, osz_file_buffer} = beatmapset;
    console.log('Данные карты будут отправлены на канал: ', id, '[');

	// console.log('stop');
	// process.exit();

    let caption;
    let caption_limit = 0;
    do {
        caption = makeCaption(beatmapset, caption_limit);
        caption_limit++;
    } while (typeof caption !== 'string');

    await dashboard.change_status({name: 'action', status: 'send_desc'});

    console.log(' * отправка бг', id);
    const no_bg_image = path.join(__dirname, '..', 'misc', 'PH67uu7hlg6Ax.png');
    const candidate_bg_path = beatmapset.background 
        ? path.join('data', 'exported_beatmaps', beatmapset.foldername, beatmapset.background) 
        : '';

    const background_path = (candidate_bg_path && existsSync(candidate_bg_path)) 
        ? candidate_bg_path 
        : no_bg_image;

    const background_image = readFileSync(background_path);
    
    const background_size = background_image.length / Megabyte;
    send_time.start = (new Date()).getTime();
    const photoMessage = await sendImage(background_image, caption);
    //const photoMessage = await sendImage_ps(background_path, beatmapset.id);
    send_time_end(background_size);

    await dashboard.change_status({name: 'action', status: 'send_preview'});
    console.log(' * отправка превью', id);
    const previewMessage = await sendAudio(`https://b.ppy.sh/preview/${id}.mp3`);

    await dashboard.change_status({name: 'action', status: 'send_osz'});
    console.log(' * отправка osz файла карты', osz_filename);

    const osz_file_size = osz_file_buffer.length / Megabyte;
    
    console.log(' * Размер карты:', osz_file_size.toFixed(2) + ' МБ');
    
    send_time.start = (new Date()).getTime();
    //const result = await send_osz_ps(beatmapset);
    const result = await sendOsz(beatmapset);
    send_time_end(osz_file_size);

    console.log(']');

    return result;
    
}
exports.sendNewBeatmap = sendNewBeatmap;
