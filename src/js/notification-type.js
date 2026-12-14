export let notificationTypeList = [
    {
        name: 'PLUGIN',
        label: '插件通知'
    },
    {
        name: 'TELEGRAM',
        label: 'TG 通知'
    },
    {
        name: 'MAIL',
        label: '邮箱通知'
    },
    {
        name: 'SERVER_CHAN',
        label: 'Server 酱'
    },
    {
        name: "BARK",
        label: "Bark 通知"
    },
    {
        name: 'WEB_HOOK',
        label: 'WebHook'
    },
    {
        name: 'ASTRBOT',
        label: 'AstrBot'
    },
    {
        name: 'EMBY_REFRESH',
        label: 'Emby 媒体库刷新'
    },
    {
        name: 'SHELL',
        label: '执行外部程序'
    },
    {
        name: 'FILE_MOVE',
        label: '文件移动'
    },
    {
        name: 'OPEN_LIST_UPLOAD',
        label: 'OpenList 上传'
    }
]

export let getLabel = (name) => {
    if (name === 'SYSTEM') return '系统通知（已移除）';
    return notificationTypeList.find(item => item.name === name)?.label ?? name ?? '未知通知';
}
