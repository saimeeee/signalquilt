# Signal Quilt

把一段旋律织成拼布，寄给朋友一张能打开来演奏的唱片封面。

[在线试玩](https://saimeeee.github.io/signalquilt/) · [下载离线单文件版](https://github.com/saimeeee/signalquilt/releases/latest/download/signalquilt.html) · [English](README.md)

[![Signal Quilt 的拼布琴格和播放控制](docs/preview.png)](https://saimeeee.github.io/signalquilt/)

## 试奏《Night ferry》

1. 打开下面的封面，按播放。你会听到一段 82 BPM 的钟音旋律。
2. 从空格拖过，沿途的音符就会亮起。从亮格开始拖，可以擦掉一串音符。每一列是一个八分音符，每一行对应一个音高。
3. 切换到 **Reed** 音色，再用 **Save artwork** 保存你的版本。把这张原始 PNG 拖回乐器，音符、速度和音色都会恢复。

[<img src="docs/postcards/night-ferry.png" width="360" alt="打开 Night ferry 的可演奏封面">](https://saimeeee.github.io/signalquilt/#q1.82.1.00802008082082021090050540400101)

**Share pattern** 可以复制包含完整乐谱的链接，适合在会压缩图片的聊天软件里分享。要在剪辑或编曲软件里使用，点 **Export WAV** 即可得到 44.1 kHz、16 位的立体声循环。

## 离线与键盘

下载单文件版后，双击 HTML 即可使用。电脑上可以用方向键移动到相邻琴格，再按空格或回车修改音符。手机上可以切换前八步和后八步。

乐谱保存在 PNG 的标准文本字段中。转发时选择原图或作为文件发送。截图和重新压缩的图片可能丢失乐谱。浏览器也会在允许本地存储时记住上次编辑的图案。

## 本地开发

克隆仓库后直接打开 `index.html`。如已安装 Node.js 18 或更高版本，可以运行下面的命令。

```sh
node --test test/engine.test.cjs test/postcard.test.cjs
node tools/build-portable.mjs signalquilt.html
```

[MIT 许可证](LICENSE)
