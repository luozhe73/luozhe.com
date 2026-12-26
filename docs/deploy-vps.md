# 部署到 VPS

本文介绍如何用 Nginx 在 VPS 上托管本站的静态文件。站点全部是静态文件，服务器上不需要运行任何应用进程；只有在服务器上构建时才需要 Node.js（见第 7 节）。

下面的 Nginx 配置照搬了 [vercel.json](../vercel.json) 中的缓存规则和干净 URL。

## 域名与访问方式

- 站点以 `https://luozhe73.cv` 为规范地址，规范链接、Open Graph 标签、`sitemap.xml` 和 `robots.txt` 都指向该域名。
- 域名解析到服务器后，用 Certbot 申请证书并启用 HTTPS（见文末）。在此之前以及直接用服务器 IP 访问时只能使用 HTTP，浏览器会将连接标记为不安全。
- `vercel.json` 中的 `www` 跳转只有在 Vercel 上才生效；Nginx 部署如需 `www` 跳转，要自行添加 rewrite 规则。

## 1. 构建站点

在仓库根目录下执行，需要 Node.js 24 或更高版本。

```sh
npm ci
npm run build
```

构建产物输出到 `dist/`（约 90 MB，共 350 个左右的文件）。所有媒体文件和字体文件都会重命名为带十位内容哈希的文件名，`dist/media-manifest.json` 记录了原始路径到哈希文件名的映射。

## 2. 配置 SSH 密钥登录

在本机生成一把不设密码的密钥，这样上传时不会提示输入密码：

```sh
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_vps -N ""
cat ~/.ssh/id_ed25519_vps.pub
```

通过服务商控制台或 root 密码登录一次服务器，把上面输出的公钥追加进去：

```sh
umask 077
mkdir -p ~/.ssh
echo '<id_ed25519_vps.pub 的内容>' >> ~/.ssh/authorized_keys
```

在本机确认可以使用密钥登录，然后用 `passwd` 更换 root 密码：

```sh
ssh -i ~/.ssh/id_ed25519_vps root@<server-ip>
```

## 3. 准备服务器

确认操作系统：

```sh
cat /etc/os-release
```

Debian 或 Ubuntu：

```sh
apt update
apt install -y nginx
```

AlmaLinux、Rocky Linux 或其他 RHEL 系发行版：

```sh
dnf install -y nginx
systemctl enable --now nginx
```

创建版本目录：

```sh
mkdir -p /var/www/luozhe-studio/releases
```

## 4. 配置 Nginx

将下面的内容保存为 `/etc/nginx/conf.d/luozhe-studio.conf`，上述各个发行版的 Nginx 都会在 `http` 块中加载这个目录下的配置。在 Debian 和 Ubuntu 上，还需要删除自带的默认站点，因为它已经占用了 80 端口的默认服务器：

```sh
rm /etc/nginx/sites-enabled/default
```

```nginx
map $uri $luozhe_cache_control {
    default                                             "public, no-cache";
    ~^/assets/                                          "public, max-age=31536000, immutable";
    "~^/(media|fonts)/.+\.[a-f0-9]{10}\.[a-z0-9.]+$"   "public, max-age=31536000, immutable";
}

server {
    listen 80 default_server;
    server_name luozhe73.cv;

    root /var/www/luozhe-studio/current;
    index index.html;

    add_header Cache-Control $luozhe_cache_control;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/css application/javascript application/json image/svg+xml;

    rewrite ^/(.+)/$ /$1 permanent;

    location / {
        try_files $uri $uri.html $uri/ =404;
    }
}
```

- **缓存规则。** `/assets/` 下的文件以及 `/media/` 和 `/fonts/` 下带哈希的文件缓存一年。其余文件（包括 HTML 页面、`media-manifest.json` 和 `media/credits.txt`）每次请求都会重新校验，因此访客在下一次访问时就能拿到新版本。
- **预压缩文件。** 不要把 `application/gzip` 或 `application/octet-stream` 加入 `gzip_types`。`.gz` 和 `.bpk` 文件由应用自行解压，必须原样到达浏览器。
- **干净 URL。** `/about` 提供 `about.html` 的内容，带尾斜杠的地址会跳转到不带斜杠的地址。
- **MIME 类型。** Nginx 默认的 MIME 表已经覆盖 `.wasm`、`.woff2`、`.webp` 和 `.m4a`。`.gz`、`.bpk`、`.ktx2` 和 `.hdr` 等二进制格式以原始字节下载，使用 `application/octet-stream` 即可。

应用配置：

```sh
nginx -t
systemctl reload nginx
```

如果之后仍然无法访问站点，请在服务器防火墙（例如 `ufw allow 'Nginx HTTP'`）和服务商的网络设置中放行 80 端口。

## 5. 上传站点

在本机的仓库根目录下，把构建产物上传到服务器上的一个新版本目录：

```sh
tar -C dist -czf studio-site.tgz .
scp -i ~/.ssh/id_ed25519_vps studio-site.tgz root@<server-ip>:/tmp/
rm studio-site.tgz
```

在服务器上，把压缩包解压到新版本目录，并把 `current` 链接指向它。Nginx 在每次请求时都会重新解析这个链接，因此不需要重新加载，访客也不会看到只上传了一半的版本。

```sh
release=/var/www/luozhe-studio/releases/$(date -u +%Y%m%dT%H%M%SZ)
mkdir "$release"
tar -xzf /tmp/studio-site.tgz -C "$release"
chmod -R a+rX "$release"
ln -sfn "$release" /var/www/luozhe-studio/current
rm /tmp/studio-site.tgz
```

如果新版本有问题，可以把 `current` 链接重新指向上一个版本目录来回退。更早的版本目录可以删除。

## 6. 验证

在本机确认各类文件返回的 `Cache-Control` 响应头符合预期：

```sh
curl -sI http://<server-ip>/ | grep -i -E "^HTTP|cache-control"
curl -sI http://<server-ip>/about | grep -i -E "^HTTP|cache-control"
curl -sI http://<server-ip>/media-manifest.json | grep -i -E "^HTTP|cache-control"
```

然后检查清单中的一个带哈希的文件：

```sh
asset=$(curl -s http://<server-ip>/media-manifest.json | grep -o '"/media/[^"]*\.[a-f0-9]\{10\}\.[a-z0-9.]*"' | head -n 1 | tr -d '"')
curl -sI "http://<server-ip>$asset" | grep -i -E "^HTTP|cache-control|content-type"
```

在浏览器中打开 `http://<server-ip>` 并确认：

- 3D 房间可以加载，加载界面能够正常结束。
- `http://<server-ip>/about` 可以显示关于页。
- 窗边遥控器可以切换城市、天气和时段，包括来自 Open-Meteo 的实时天气。

## 7. 发布更新

有两种方式，任选其一。它们都会在服务器上创建一个新的版本目录，并把 `current` 链接指向它。发布完成后会自动删除更早的版本目录，只保留当前版本和上一个版本，因此最多只占用两个版本的空间。两种方式都从 `.env.vps.local` 读取服务器信息，该文件已被 git 忽略：

```sh
DEPLOY_HOST=<server-ip>
DEPLOY_USER=root
DEPLOY_SSH_KEY=~/.ssh/id_ed25519_vps
```

`DEPLOY_USER` 和 `DEPLOY_SSH_KEY` 是可选项。如果使用的是 SSH 默认会读取的密钥，可以不设置 `DEPLOY_SSH_KEY`。

### 方式一：在服务器上构建

服务器从 GitHub 拉取代码并构建，本机只需要发送几条 SSH 命令。本机到服务器的网络较慢时，这种方式要快得多。

使用这种方式需要满足以下条件：

- **服务器已安装 Node.js 24**，与 `.nvmrc` 的要求一致。
- **服务器可以读取 GitHub 仓库**。私有仓库需要在仓库的 **Settings → Deploy keys** 中添加服务器上的只读部署密钥。
- **本机的改动已提交并推送**。脚本部署的是本机当前的提交，有未提交的改动时它会拒绝执行。

```sh
npm run deploy:vps:remote
```

代码保存在服务器的 `/var/www/luozhe-studio/source` 目录中。只有 `package-lock.json` 发生变化时才会重新安装依赖。

### 方式二：在本机构建后上传

在本机构建站点，把 `dist/` 压缩后上传到一个新的版本目录，并把服务器切换到该版本。这种方式不要求服务器能访问 GitHub。

```sh
npm run deploy:vps
```

如果希望手动部署，请重复第 1 步和第 5 步。

浏览器不会缓存 `index.html`，因此访客在下一次访问时就能拿到新版本。

## 之后：启用 HTTPS

域名 `luozhe73.cv` 解析到服务器之后，用 Certbot 申请免费证书，它会自动改写 Nginx 配置并加上 HTTP 到 HTTPS 的跳转：

Debian / Ubuntu：

```sh
apt install -y certbot python3-certbot-nginx
certbot --nginx -d luozhe73.cv
```

RHEL 系发行版把 `apt install -y` 换成 `dnf install -y` 即可。如果 `www.luozhe73.cv` 也解析到了服务器，再追加 `-d www.luozhe73.cv`。证书会自动续期。

请保留 `default_server`，这样直接通过 IP 地址发起的请求也能得到响应。
