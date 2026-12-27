# 绿叶图床 · Leaf Gallery

兰空图床 Lsky Pro+ V3 的独立前端：Vue 3、Vite、Tailwind 4、Reka UI、TanStack Query。
部署在 Cloudflare Pages，由 Pages Functions 把 `/api/v3/*` 转发到 V3 站点，因此登录会话归属本站域名。

## 开发

```bash
npm install
npm run dev       # 开发，接口代理到 V3 站点
npm run build     # 类型检查并构建到 dist
npm run api:sync  # 从 V3 站点重新生成接口类型；用到的接口缺失时会报错
```

## 部署

构建命令 `npm run build`，输出目录 `dist`，Node 版本见 `.nvmrc`。

| 环境变量 | 说明 |
|---|---|
| `LSKY_ORIGIN` | V3 站点地址，默认 `https://img.css.sd` |
| `LEAF_PROXY_KEY` | 可选。与源站约定的密钥，源站据此采信 `X-Leaf-Client-IP` 里的访客 IP |

## 范围

包含首页、登录注册、上传（支持分片）、图片、相册、分享和广场。订单、账号设置、管理后台等跳转到 V3 站点；社交登录和通行密钥也只能在 V3 站点使用。

GitHub Actions 每天比对一次 V3 接口文档，用到的接口有变化时任务失败并发邮件提醒。
