const fs = require('fs');
const path = require('path');
const { MYSQL_SAVE, MYSQL_GET_ALL, get_connection, select_mysql_model } = require('mysql-tools');
const { prepareDB } = require('../../tools/DB.js');
const { GET_VALUES_FROM_OBJECT_BY_KEY } = require('../../tools/misc.js');
const { DB_TELEGRAM, DB_BEATMAPS } = require('../../data/config.js');

(async function () {
    await prepareDB();

    const db_rows = await MYSQL_GET_ALL({ action: 'sended_map' });
    const db_ids = GET_VALUES_FROM_OBJECT_BY_KEY(db_rows, 'beatmapset_id')
        .map(Number)
        .filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647);

    const json_path = path.join(process.cwd(), 'sended_from_chat.json');
    const file_json = JSON.parse(fs.readFileSync(json_path, 'utf-8'));
    const chat_ids = file_json.beatmapset_ids
        .map(Number)
        .filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647);

    const all_unique_ids = [...new Set([...db_ids, ...chat_ids])].sort((a, b) => a - b);
    const clean_records = all_unique_ids.map(id => ({ beatmapset_id: id }));

    console.log(`Было строк в базе (с дублями): ${db_rows.length}`);
    console.log(`Итого чистых уникальных ID (база + чат): ${clean_records.length}`);

    await select_mysql_model('sended_map').truncate();
    await MYSQL_SAVE('sended_map', clean_records, false);

    const after_rows = await MYSQL_GET_ALL({ action: 'sended_map' });
    console.log(`Готово! Теперь в базе ровно: ${after_rows.length} уникальных записей.`);

    await get_connection(DB_TELEGRAM)?.connection.close();
    await get_connection(DB_BEATMAPS)?.connection.close();
})();
