# App Store 接续：Bible Memory | Lucas Academy

更新时间：2026-12-20 UTC / 2026-12-19 PST。**正式审核尚未提交。**

Owner 已确认 **1.0.0 (5)** 真机测试通过，并授权正式提审。随后 Owner
报告当前电脑不能上传，要求暂停并换电脑。不要在原电脑继续尝试 Apple 上传
或正式提交；原因没有诊断，不据此判断为网络、硬件或 Apple 故障。

## 换电脑后从这里开始

```bash
git clone https://github.com/yancyqin/lucas-academy-bible.git
cd lucas-academy-bible
git fetch origin release/bible-memory-1.0.0
git switch --track origin/release/bible-memory-1.0.0
npm ci
npm run ios:preflight
```

使用 Node.js 22 或更新版本。已有 checkout 时只需 fetch 并切到该分支。
当前只需网页中的商店资料和审核操作，**不要求新电脑装 Xcode或重新上传二进制**。
build 5 已在 Apple 处理完成并进入 TestFlight Testing。不要为了填写文案生成 build 6。

正式版页面：[App Store Connect](https://appstoreconnect.apple.com/apps/6846208396/distribution/ios/version/inflight)。
先读 [release-state.json](release-state.json)，它区分已确认结果和未完成项目。

## 已确认的决定和结果

| 项目 | 当前结果 |
| --- | --- |
| 产品 | Bible Memory \| Lucas Academy；设备上简称 Bible Memory |
| App Apple ID | 6846208396 |
| Bundle ID | org.lucasacademy.biblesequence |
| 版本 / 构建 | 1.0.0 / 5 |
| TestFlight | Testing；Owner Testing 组；Owner 已确认测试通过 |
| 正式审核 | 未提交；最后状态 Prepare for Submission |
| 首发 | 仅美国，免费，无 IAP |
| 版权署名 | 2026 Lucas Academy（Owner 确认） |
| 发布方式 | Manually release this version；审核通过后仍手动发布 |
| 分类 | Education / Reference |
| 年龄分级 | Apple 根据完整圣经内容问卷计算为 13+ |
| 隐私标签 | Data Not Collected 已发布；隐私链接仍有提审校验项，见下文 |
| iOS 经文 | 完全离线 WEB Classic + CUV；Daily Verse 按设备日期从内置经文轮换 |
| NIV / YouVersion | 未加入 iOS；联网功能保留在网页版本 |
| 审核联系人 | 姓名及电话已填入 Apple；最新邮箱 admin@lucasacademy.org |

电话、Apple 登录凭据、证书、描述文件和私钥不进入 Git。若新电脑上的 Apple
页面没有保留电话，请 Owner 直接在 Apple 中填写。不要填写遮蔽占位值。

## 最后一次 Apple 校验及尚未完成的工作

点击过 **Add for Review**，Apple 返回 **Unable to Add for Review**：

1. **Chinese (Simplified)** 缺少 Description、Keywords、Support URL。
   切换到中文后，最后读取的字段为空；此前填入动作没有证明保存成功。
   从 [listing.json](listing.json) 复制 `localizations.zh-Hans` 的完整文案，
   Support URL 使用该文件顶层的 `supportUrl`。保存完成后重新加载页面，逐项对照。
   英文 Description、Keywords、Support URL 已在重新加载后确认存在；仍应在新电脑复核。
2. **Privacy Policy URL** 仍被报告为缺少。App Privacy 的英文链接曾保存，
   但最终提审校验未通过；检查每个已添加的本地化，保存
   `https://lucasacademy.org/privacy#bible-sequence-app`，再重新加载验证。
   不要重新猜测隐私收集类别或把已发布的 Data Not Collected 改掉。
3. **One or more screenshots must finish uploading.** 英文页面中 iPhone 和 iPad
   各显示 1 张，但 Apple 未确认全部处理完成。新电脑先看现状，完成的文件无需重传。
   如果仍失败，使用本 PR 的原生截图重新上传并核对实际预览。

暂停时只是选中了中文表单，没有执行最终 **Submit for Review**。
不得把本地草稿、文件选择成功、截图计数或 TestFlight Testing 当作正式审核已提交。

## 上传前检查（每台电脑独立）

1. `npm run ios:preflight` 检查本地版本、构建号、文案限制和截图的原始尺寸及哈希。
   这一步不访问 Apple，也不能证明上传能力。
2. 在 Owner 指定的新电脑上，确认 App Store Connect 可用、登录的是正确团队和应用。
   用浏览器文件选择器选中本 PR 的实际截图，确认浏览器能读取本地文件；取消选择
   即可完成读取检查，不必上传测试文件。若工具不能确认能读取文件，不把此项设为 true。
3. 把 [machine-check.example.json](machine-check.example.json) 复制到
   **gitignored** 的 `build/app-store/upload-machine-check.json`。填写当前
   `hostname`、当前 ISO `checkedAt` 和真实核对结果。可用下面的只读命令取得这两个值：

   ```bash
   node -e "console.log(require('node:os').hostname()); console.log(new Date().toISOString())"
   ```

   仅在实际确认后把三个检查项设为 true。原电脑的本地记录是 `blocked: true`，
   不得复制到新电脑，也不得为通过检查擅自清除原电脑的 block。
4. `npm run ios:preflight -- --for-upload` 必须通过。该命令拒绝未知、过期、其他
   电脑的检查记录，以及 Owner 标记为不能上传的电脑。
5. 先上传第一张真实上架截图，确认 Apple 处理完成并能看到对应预览，再上传其余
   文件。文件选择器的成功返回和界面上的数量不代表处理成功。发现问题立即停止。

此脚本不上传文件、不登录 Apple、不操作密钥，也不批准自动发布。新二进制才需要
额外运行 `npm run ios:preflight -- --for-upload --binary` 并检查签名、账号和 Apple
当前 SDK 要求。已处理的 build 5 不需要这一步。

## 可携带的发布资料

- [listing.json](listing.json)：准确的英 / 简中文案、副标题、关键词、链接和审核说明。
  `review.signInRequired` 是 false；App Review 中取消 Sign-in required。
- [screenshots.json](screenshots.json)：文件哈希、尺寸和来源记录。
- [iPhone 6.3 英文 Daily Verse](screenshots/iphone-6.3-daily-web.jpg)：1206 × 2622，JPEG 无透明通道。
- [iPad 13 中文 Daily Verse](screenshots/ipad-13-daily-cuv.jpg)：2064 × 2752，JPEG 无透明通道。

两张截图均来自当前 build 5 模拟器的原生 framebuffer，没有浏览器 / 模拟器外框。
它们分别展示 WEB 英文与 CUV 中文。需要额外截图时从同一构建的真实 UI 导出，
不要用旧版猜词完成页截图，不伪造操作状态。

已核对的原生包、IPA、完整日志和本地 UI 记录在原电脑的 gitignored
`build/app-store/2026-12-19-build5/`；本次商店准备在 `2026-12-20-submission/`。
这些大文件和签名材料不随 PR 公开。新电脑完成本轮商店提审不需要它们。
原 IPA SHA-256 和 native index 哈希保存在 [release-state.json](release-state.json)。

## 提交步骤

在新电脑完成上面的核对后：

1. 确认中英文资料保存后仍存在，隐私 URL 齐全，两种设备截图已处理完成。
2. 确认 Build 选择 **1.0.0 (5)**，联系人邮箱 **admin@lucasacademy.org**，
   无需登录；首发仅美国、免费、手动发布。
3. 点击 **Add for Review**；按实际返回的校验项修正，不猜测成功。
4. 在 Draft Submission / App Review 中执行 **Submit for Review**。
   核对保存后的 **Waiting for Review**（或已进入 In Review），再更新
   release-state.json 并记录时间。Ready for Review 仍不是正式提交完成。
5. 审核通过后保留手动发布，等 Owner 安排正式上线。

## 已完成的网页和隐私页工作

网页 UI 修复已上线：[bible.lucasacademy.org](https://bible.lucasacademy.org/)，
Worker 版本 `8529755b-fa23-48f6-81fd-c86b9559e350`。本 PR 不需要再次部署网页。

官网隐私页 Bible Sequence → Bible Memory 名称更新已在另一仓库发布，
commit `803eeeecb8fd18eb6151865a2f696e8e20456c21`，英 / 西 / 中 / 韩 / 日已核对；
原有 `#bible-sequence-app` 链接保留，线上英文段落已确认显示新名。

13+ 问卷按完整内置经文填写：Horror/Fear、Alcohol References、Mature/Suggestive、
Sexual Content、Realistic Violence、Weapons 为 Infrequent；没有 graphic sexual
content、prolonged graphic violence、赌博、聊天、广告或不受限浏览器功能。
这是对当前文本内容的填写记录，不应为了降低年龄分级改成全 No。

参考：[Apple 提交流程](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app)、
[截图规格](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)、
[年龄分级定义](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)。
