const home: Menu.MenuOptions = {
  name: 'tool',
  path: '/workplace',
  meta: {
    icon: 'i-bd-all-application',
    isAffix: false,
    isFull: false,
    isHide: false,
    isKeepAlive: true,
    isLink: '',
    index: 7,
    title: '工作台'
  },
  children: [
    {
      name: 'workplaceManage',
      path: '/workplace/manage',
      meta: {
        icon: 'i-bd-application',
        isAffix: false,
        isFull: false,
        isHide: false,
        isKeepAlive: true,
        isLink: '',
        title: '应用管理'
      }
    },
    {
      name: 'workplaceAccess',
      path: '/workplace/access',
      meta: {
        icon: 'i-bd-shield',
        isAffix: false,
        isFull: false,
        isHide: false,
        isKeepAlive: true,
        isLink: '',
        title: '应用权限组'
      }
    },
    {
      name: 'workplaceGateway',
      path: '/workplace/gateway',
      meta: {
        icon: 'i-bd-api',
        isAffix: false,
        isFull: false,
        isHide: false,
        isKeepAlive: true,
        isLink: '',
        title: '开放平台'
      }
    },
    {
      name: 'workplaceConfiguration',
      path: '/workplace/configuration',
      meta: {
        icon: 'i-bd-setting-config',
        isAffix: false,
        isFull: false,
        isHide: false,
        isKeepAlive: true,
        isLink: '',
        title: '工作台设置'
      }
    }
  ]
};
export default home;
