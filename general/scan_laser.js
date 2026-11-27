
const path = require('node:path');
require('colors');

const dashboard = require('dashboard_framework');

const { get_last_beatmap, clear_last_beatmap } = require("../tools/last_beatmap.js");
const { sendNewBeatmap } = require("../tools/sendNewBeatmap.js");
const { makeOsz } = require('../tools/makeOsz.js');
const { beatmaps_lists_add } = require('../tools/beatmaps_lists.js');
const { osulaser } = require('../data/config.js');
const lastfolder = require('../tools/lastfolder.js');
const { open_realm, get_realm_objects, set_laser_files_path, export_beatmapset, laser_beatmap_status } = require('osu-tools');
const { laser_beatmaps_verify } = require('../tools/laser_beatmaps_verify.js');
const { checkDir } = require('../tools/misc.js');
const clean_exported = require('../tools/clean_exported.js');

let start_from_last_beatmap = true;

const exported_beatmaps_path = path.join(__dirname, '..', 'data', 'exported_beatmaps');

async function scan_laser() {
	checkDir(exported_beatmaps_path);

	const realm_path = path.join(osulaser, 'client.realm');
	const realm = open_realm(realm_path);
	const beatmapsets = [...get_realm_objects(realm, 'BeatmapSet')]
		.filter ( v => v.Status === laser_beatmap_status.Loved || v.Status === laser_beatmap_status.Approved || v.Status === laser_beatmap_status.Ranked)
		.sort((a, b) => a.OnlineID - b.OnlineID);
	set_laser_files_path(osulaser);

    //console.log(beatmapsets);
	lastfolder.set_len(beatmapsets.length);

	const lastbeatmap = get_last_beatmap();
	const last_id = lastbeatmap ? Number(lastbeatmap.split(' ')[0]) : 0;
	if (last_id > 0) {
		console.log('Запуск с последней сохраненной карты ID:'.yellow, last_id);
	}

	for (let beatmapset of beatmapsets) {

		lastfolder.inc();

		if (start_from_last_beatmap && last_id > 0) {
			if (beatmapset.OnlineID <= last_id) {
				continue;
			}
			start_from_last_beatmap = false;
		}

		
		//console.log('beatmapset.Beatmaps.length', beatmapset.Beatmaps.length)
		//console.log('beatmapset.Beatmaps', beatmapset.Beatmaps)

		const verify_result = await laser_beatmaps_verify(beatmapset);

		if (!verify_result) {
			//console.log(' S карта будет пропущена.'.yellow);
			continue;
		}

		let exported_beatmapset = null;
		try {
			exported_beatmapset = export_beatmapset(beatmapset, exported_beatmaps_path);
		} catch (e) {
			console.log(` E [${beatmapset.OnlineID}] отсутствуют файлы карты в хранилище lazer, добавляем в download_map`.red);
			await beatmaps_lists_add('download_map', beatmapset.OnlineID);
			continue;
		}

		let beatmapset_osz = null;
		try {
			beatmapset_osz = await makeOsz({

				...verify_result,
				foldername: path.basename(exported_beatmapset.exported_path),
				absolute_path: exported_beatmapset.exported_path
			});

			if (beatmapset_osz) {
				const assetsHost = 'https://' + 'assets' + '.ppy.sh';
				const osuHost = 'https://' + 'osu' + '.ppy.sh';

				const bgUrl = `${assetsHost}/beatmaps/${beatmapset_osz.id}/covers/cover@2x.jpg`;
				const iconUrl = `${assetsHost}/beatmaps/${beatmapset_osz.id}/covers/card.jpg`;
				const setUrl = `${osuHost}/beatmapsets/${beatmapset_osz.id}`;

				await dashboard.css_apply({
					selector: 'body', 
					prop: 'background-image', 
					value: `url(${bgUrl})`,
				});

				await dashboard.emit_event({
					feedname: 'events',
					type: 'beatmap',
					title: `${beatmapset_osz.title}`,
					desc: `${beatmapset_osz.artist}`,
					url: {
						href: setUrl,
					},
					icon: iconUrl,
					sound: 'notify'
				});




				if (await sendNewBeatmap(beatmapset_osz)) {
					await beatmaps_lists_add('sended_map', beatmapset_osz.id);
				}
			}
		} finally {
			clean_exported(exported_beatmapset.exported_path);
			if (beatmapset_osz?.osz_filename) {
				clean_exported(path.join(exported_beatmaps_path, beatmapset_osz.osz_filename));
			}
		}


	}	

	console.log('Все карты были просканированы'.yellow);
    await dashboard.change_status({name: 'action', status: 'end'});
    clear_last_beatmap();

    await new Promise(resolve => setTimeout(resolve, 86400000));


}
exports.scan_laser = scan_laser;
