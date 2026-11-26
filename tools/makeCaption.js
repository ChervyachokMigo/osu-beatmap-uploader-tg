require('colors');
const path = require('path');

const { get_date_string, GET_VALUES_FROM_OBJECT_BY_KEY } = require('./misc');
const { existsSync, readFileSync, writeFileSync, mkdirSync } = require('fs');

function saveCaption(caption_path, caption) {
    mkdirSync(path.dirname(caption_path), { recursive: true });
    writeFileSync(caption_path, caption, { encoding: 'utf8' });
}

function makeCaption(beatmapset, short = 0) {

    const caption_path = path.join('captions', beatmapset.id + ".txt");


    var caption = ``;

    caption += beatmapset.artist ? `Artist: ${beatmapset.artist}\n` : '';
    caption += beatmapset.title ? `Title: ${beatmapset.title}\n` : '';
    caption += beatmapset.creator ? `Creator: ${beatmapset.creator}\n` : '';
    caption += beatmapset.bancho_beatmap_info.status ? `Status: #${beatmapset.bancho_beatmap_info.status}\n` : '';
    caption += beatmapset.source ? `Source: ${beatmapset.source}\n` : '';
    caption += beatmapset.tags ? `Tags: ${(beatmapset.tags.filter(x=> x.length < 25).join(' '))}\n` : '';
    const rankedDateObj = beatmapset.bancho_beatmap_info.ranked_date ? new Date(beatmapset.bancho_beatmap_info.ranked_date) : null;
    const isValidDate = rankedDateObj && !isNaN(rankedDateObj.getTime());
    caption += isValidDate ? `Date: ${get_date_string(rankedDateObj)}\n` : '';

    var beatmap_srs = [];
    for (let i in beatmapset.beatmap) {
        let bancho_beatmap = beatmapset.bancho_beatmap_info.beatmaps.filter(val => beatmapset.beatmap[i].md5_hash === val.checksum);
        if (bancho_beatmap.length > 0) {
            let diff =  Number(bancho_beatmap[0].difficulty_rating);
            beatmapset.beatmap[i].difficulty_rating = diff;
            beatmap_srs.push(Math.trunc(diff));
        }
    }

    beatmap_srs = beatmap_srs.filter((value, index, self) => { return self.indexOf(value) === index; });

    beatmap_srs.sort();

    beatmapset.beatmap.sort((a, b) => b.difficulty_rating - a.difficulty_rating);

    let beatmaplimits = beatmapset.beatmap.length - short;
    let beatmap_counts = 0;

    for (let beatmap of beatmapset.beatmap) {
        if (beatmap_counts < beatmaplimits) {
            caption += ' ' + beatmap.difficulty + ' | ';
            if (beatmap.difficulty_rating !== undefined) {
                caption += beatmap.difficulty_rating.toFixed(2) + '★ \n';
            }
            //caption += beatmap.md5_hash + '\n';
        }
        beatmap_counts++;
    }

    if (beatmaplimits < beatmapset.beatmap.length) {
        caption += `...и еще ${beatmapset.beatmap.length - beatmaplimits} карт\n`;
    }


    var gamemodes = GET_VALUES_FROM_OBJECT_BY_KEY(beatmapset.beatmap, 'gamemode').filter((value, index, self) => { return self.indexOf(value) === index; });
    gamemodes = gamemodes.map(i => '#' + i);
    caption += gamemodes.join(' ');
    caption += '\n';

    if (beatmap_srs.length > 0) {
        beatmap_srs = beatmap_srs.map(i => '#' + i + '_star');
        caption += beatmap_srs.join(' ');
        caption += '\n';
    }

    if (isValidDate) {
        caption += '#ranked_' + rankedDateObj.getFullYear();
        caption += '\n';
    }


    caption += `LINK: https://osu.ppy.sh/beatmapsets/${beatmapset.id}\n`;

    if (caption.length > 1024) {
        if (beatmaplimits > 0) {
            console.log(' L слишком длинное сообщение, пробуем убрать одну сложность'.yellow, beatmapset.id);
            return false;
        }
        caption = caption.substring(0, 1020) + '...';
    }


    saveCaption(caption_path, caption);

    return caption;
}
exports.makeCaption = makeCaption;
