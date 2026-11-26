const fs = require( 'fs');

var file_json = JSON.parse(fs.readFileSync('chat_result.json'));

console.dir(1, {depth: null})


fs.writeFileSync('sended_from_chat.json', JSON.stringify(get_ids(file_json)));


function get_ids(file_json){
    var ids = [];
    for (let message of file_json.messages){
        if (!Array.isArray(message.text_entities)) continue;
        for (let entity of message.text_entities) {
            const url = entity.type === 'link' ? entity.text : (entity.type === 'text_link' ? entity.href : '');
            const match = url && url.match(/osu\.ppy\.sh\/beatmapsets\/(\d+)/);
            if (match && match[1]) {
                ids.push(Number(match[1]));
            }
        }
    }
    return {beatmapset_ids: ids};
}
