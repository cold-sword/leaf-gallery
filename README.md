# Leaf Gallery

[English](README.en.md)

兰空图床 Lsky Pro+ **V3** 的独立前端，绿叶主题。用 Vue 3、Vite、Tailwind 4、Reka UI 和 TanStack Query 写成，部署在 Cloudflare Pages，直接使用你自己图床的账号和数据。

演示：<https://lsky.css.sd>

## 功能

- 首页：飘叶与滚动动画，全站图片数、存储和运营天数
- 上传：拖拽、粘贴、大文件分片、从网址上传、游客上传
- 图片：搜索、排序、按月份筛选、批量操作、替换图片、查找相似图片、访问统计、最近删除
- 相册、带访问码的分享、图片广场、作者主页
- AI（3.2.0 起，需要在 V3 后台配置好 AI 服务）：批量推荐标签和文件名、生成描述、识别文字，以及可以对话的图库助手
- 中文和英文界面，深色模式，适配手机

订单、工单、账号设置和管理后台会跳转到 V3 站点。社交登录和通行密钥绑定 V3 站点的域名，也只能在那里使用。

## 部署到 Cloudflare Pages

需要一个能从公网访问的 Lsky Pro+ V3 站点（按 3.2.0 的接口开发，不支持 V2）。

1. Fork 本仓库。
2. 在 Cloudflare 控制台新建 Pages 项目并连接仓库，构建命令填 `npm run build`，输出目录填 `dist`。
3. 添加环境变量 `LSKY_ORIGIN`，值为你的图床地址，如 `https://img.example.com`。
4. 部署。之后修改环境变量，需要重新部署才会生效。

| 环境变量 | 必填 | 说明 |
|---|---|---|
| `LSKY_ORIGIN` | 是 | V3 站点地址 |
| `SITE_NAME` | 否 | 网页标题，默认使用图床的站点名称 |
| `SITE_DESCRIPTION` | 否 | 给搜索引擎看的描述 |
| `LEAF_PROXY_KEY` | 否 | 与源站约定的密钥，见下文 |

### 首页数据

数字来自 V3 首页的“数据条”版块。它默认是隐藏的，在 V3 后台的首页编辑里显示并发布后，这里才会出现。

### 访客真实 IP

接口由 Pages Functions 转发，图床默认看不到访客的真实 IP，登录限频和游客上传限制会把不同访客算在一起。设置 `LEAF_PROXY_KEY` 后，转发时会带上 `X-Leaf-Client-IP` 和 `X-Leaf-Key`。请在源站的反向代理里核对密钥，一致时才采信这个 IP，否则任何人都能伪造。

## 开发

```bash
cp .env.example .env   # 填上图床地址
npm install
npm run dev
npm run build          # 类型检查并构建
npm run api:sync       # 从图床重新生成接口类型，用到的接口缺失时会报错
```

新增页面时，要把路径同步加到 `public/_redirects`。

界面文字写成 `t('中文')`，并在 `src/locales/en.ts` 里加上英文，漏写时构建会报错。语言依次取账号设置、上次的选择、浏览器语言和站点默认语言。

GitHub Actions 每天比对一次 V3 接口。需要在仓库的 Settings → Secrets and variables → Actions → Variables 里添加 `LSKY_ORIGIN`，不填则跳过。

GitHub 会停用公开仓库里 60 天没有新提交的定时任务，停用后到 Actions 页面重新启用即可。

## 许可证

[MIT](LICENSE)。本项目是第三方前端，与 Lsky Pro 官方无关，不包含图床程序，使用前需要自行取得 Lsky Pro+ 的授权。
