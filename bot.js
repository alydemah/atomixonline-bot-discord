const config = require('./config.json');
const Discord = require('discord.js')
const sql = require('mssql');


const client = new Discord.Client()

let sqlConnection = null


// This event will run if the bot starts, and logs in, successfully.
client.on('ready', () => {

    console.info("Client on ready: ");


    client.user.setPresence({
        game: {
            name: config.activity,
            type: "STREAMING",
            url: "https://www.twitch.tv/directory/game/Silkroad%20Online"
        }
    })
    
    console.info("Servers:");
    console.info(client.guilds);
   // console.log(client.guilds);


    if(false){

        server.forEach((guild) => {
            console.log(" - " + guild.name)
        })

    }
   
    mssqlConnect()
    cleanChannelData()



    if (config.enableRoleAssign)
    {
        console.log("its enabled")
    }

    startHandler()
});


client.on("guildCreate", guild => {
    // This event triggers when the bot joins a guild.
    console.log(`New guild joined: ${guild.name} (id: ${guild.id}). This guild has ${guild.memberCount} members!`);
    client.user.setActivity(`Serving ${client.guilds.size} servers`);
  });
  

client.on("guildDelete", guild => {
    // this event triggers when the bot is removed from a guild.
    console.log(`I have been removed from: ${guild.name} (id: ${guild.id})`);
    client.user.setActivity(`Serving ${client.guilds.size} servers`);
});



client.on('message', receivedMessage  => {
    console.log("Client on message: ");
    console.log(receivedMessage);

    if (receivedMessage.author == client.user) {
        return
    }

    if (receivedMessage.channel.type == "dm")
    {
        dmLog(receivedMessage.author.tag, receivedMessage.author.id, receivedMessage.content, receivedMessage.id)
        return
    }

    if (receivedMessage.guild.name == config.server)
    {
        if (receivedMessage.content.length > 0)
        {
            var channelId = new String(receivedMessage.channel).substr(2).replace(">", "");
            var content = new String(receivedMessage.content).replace("<@" + client.user.id + "> ", "")
            
            messageLog(receivedMessage.channel.name, channelId, receivedMessage.author.tag, receivedMessage.author.id, content, receivedMessage.id)

            if (receivedMessage.isMentioned(client.user))
                mentionLog(receivedMessage.channel.name, channelId, receivedMessage.author.tag, receivedMessage.author.id, content)
        }
    }
})

client.on('guildMemberAdd', member => {
    if (config.enableRoleAssign)
    {
        if (member.guild.name == config.server)
        {
            let role = member.guild.roles.find(role => role.name == config.role)
            if (!role)
                console.log("Role not found")

            member.addRole(role)
        }
    }
})
function deleteMessage(channelId, messageId)
{
    client.channels.get(channelId).fetchMessage(messageId).then(message => {
        message.delete();
    })
}

function reactMessage(channelId, messageId, emojiId)
{
    client.channels.get(channelId).fetchMessage(messageId).then(message => {
        message.react(emojiId);
    })
}

function sendMessage(channelId, message)
{
    client.channels.get(channelId).send(message)
}

function sendDm(userId, message)
{
    client.users.get(userId).send(message)
}

function cleanChannelData()
{
    sqlConnection.then(pool => {
        return pool.query`TRUNCATE TABLE _ChannelData`
    }).catch(err => {
    })
}

function insertChannel(name, channelId)
{
    sqlConnection.then(pool => {
        return pool.query`INSERT INTO _ChannelData VALUES(${name}, ${channelId})`
    }).catch(err => {
    })
}

function mssqlConnect()
{
    try
    {
        sqlConnection = new sql.ConnectionPool(config.sqlConfig).connect()
        console.info("mssql: connected!")
    }
    catch (err)
    {
        console.log(err)
    }
}

function startHandler()
{
    setInterval(function() {
        refreshHandler();
    }, config.handlerInterval);

    console.log("feature: Request Handler has started!")
}

function refreshHandler()
{
    sqlConnection.then(pool => {
        return pool.query`SELECT TOP 1 RequestId, ChannelId, ContentType, Content FROM _RequestHandler WHERE Complete = 0 ORDER BY EventTime ASC`
    }).then(result => {
        updateHandler(result.recordset[0].RequestId)
        if (result.recordset[0].ContentType == 1)
        {
            sendMessage(result.recordset[0].ChannelId, result.recordset[0].Content)
        }
        else if (result.recordset[0].ContentType == 2)
        {
            var idArr = result.recordset[0].Content.split(',')
            reactMessage(result.recordset[0].ChannelId, idArr[0], idArr[1])
        }
        else if (result.recordset[0].ContentType == 3)
        {
            deleteMessage(result.recordset[0].ChannelId, result.recordset[0].Content)
        }
        else if (result.recordset[0].ContentType == 4)
        {
            var idArr = result.recordset[0].Content.split(',')
            sendDm(idArr[0], idArr[1])
        }
    }).catch(err => {
    })
}

function updateHandler(RequestId)
{
    sqlConnection.then(pool => {
        return pool.query`UPDATE _RequestHandler SET Complete = 1 WHERE RequestId = ${RequestId}`
    }).catch(err => {
    })
}

function mentionLog(channelName, channelId, user, userId, message)
{
    sqlConnection.then(pool => {
        return pool.query`EXEC _AddMentionLog ${channelName}, ${channelId}, ${user}, ${userId}, ${message}`
    }).catch(err => {
        console.log(err)
    })
}

function messageLog(channelName, channelId, user, userId, message, messageId)
{
    sqlConnection.then(pool => {
        return pool.query`EXEC _AddMessageLog ${channelName}, ${channelId}, ${user}, ${userId}, ${message}, ${messageId}`
    }).catch(err => {
        console.log(err)
    })
}

function dmLog(user, userId, message, messageId)
{
    sqlConnection.then(pool => {
        return pool.query`EXEC _AddDMLog ${user}, ${userId}, ${message}, ${messageId}`
    }).catch(err => {
        console.log(err)
    })
}


client.login(config.token)