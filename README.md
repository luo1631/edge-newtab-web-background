# edge扩展-主页背景-网页替换

把自己的网页设为 Microsoft Edge 的新标签页背景。网页里的动画和交互照常运行，前景只保留搜索框和一排快捷网址。搜索框与快捷网址会随背景切换明暗，窗口变窄时可以横向滚动。

**[下载扩展 ZIP](https://github.com/luo1631/edge-newtab-web-background/releases/latest/download/edge-newtab-web-background.zip)** · [查看版本说明](https://github.com/luo1631/edge-newtab-web-background/releases/latest) · [体验示例背景「游境」](https://luo1631.com/)

![游境夜景下的搜索框和快捷网址，使用默认示例列表](docs/preview.png)

## 安装

1. 下载上面的扩展 ZIP，解压到打算长期保留的文件夹。无需 npm 或构建步骤。
2. 在 Edge 地址栏输入 `edge://extensions`，开启「开发人员模式」，选择「加载解压缩的扩展」。
3. 选中直接包含 `manifest.json` 的文件夹。如果下载的是 GitHub 源码，选中其中的 [extension](./extension) 文件夹。
4. 新建标签页。如果 Edge 询问是否保留更改，选择「保留更改」。扩展管理页中显示的名称是「游境 · 新标签页」。

扩展接管新标签页，不会修改浏览器的启动页、主页按钮或默认搜索引擎。临时停用扩展即可恢复原来的新标签页。升级时请保留安装目录，在原位置更新文件后重新加载扩展。卸载可能清除扩展保存的快捷网址。

## 换成自己的网页

打开安装文件夹中的 [config.json](./extension/config.json)，将 `background` 的值换成允许嵌入的网页地址，保存后新建标签页。

```json
{
  "background": "https://luo1631.com/"
}
```

默认背景是线上游境，每次新建标签页都会请求该网站。建议使用自己信任的 HTTPS 网页。如果网站禁止 iframe 嵌入，浏览器可能拒绝显示它。背景加载失败时仍能使用搜索和快捷网址。

## 使用

| 操作 | 方法 |
| --- | --- |
| 搜索或直达网页 | 输入关键词后按 Enter，或直接输入网址 |
| 添加网址 | 点击右侧的「＋」。名称留空时显示域名 |
| 编辑或删除 | 右键点击网址，或点击图标旁的「···」 |
| 调整顺序 | 拖动图标，或聚焦后按 Alt + 左右方向键 |
| 浏览更多网址 | 在列表上使用滚轮或触控板，添加按钮固定在右侧 |

## 权限与隐私

- 只申请 `search` 权限，调用 Edge 当前默认搜索引擎。浏览器地址栏仍由 Edge 管理。
- 快捷网址只保存在当前浏览器配置的扩展本地存储中。首次使用会显示五个可删除的示例。扩展没有设置数量上限，实际容量取决于浏览器存储空间。
- [Edge 的 topSites 接口](https://learn.microsoft.com/zh-cn/microsoft-edge/extensions/developer-guide/api-support) 不包含用户自定义的快捷网址，扩展列表与原生列表不会自动同步。
- 图标直接请求对应网站的 `/favicon.ico`，不附带收藏路径、查询参数或来源页。网站会收到图标请求。加载失败时显示内置图标或名称首字。
- 背景在沙盒 iframe 中运行。扩展不会把搜索内容或快捷网址列表交给背景网页。背景网页本身的网络请求和交互由该网站处理。

## 开发与测试

[extension](./extension) 包含全部运行文件。在已安装 Edge、Python 和 Playwright 的环境中，从仓库根目录运行 `python tests/extension.browser.py`。测试使用临时浏览器配置和本地图标服务，覆盖 4 种列表长度与 8 种窗口宽度，检查旧数据、图标回退、横向滚动和移除背景后的搜索。
