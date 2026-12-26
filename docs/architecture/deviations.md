# 架构偏差与未完成项

本仓库不采用 `frontend-app` 或 `frontend-shell` 的目录 Profile，因为它是版本化 npm 公共包，而非浏览器 App 或主应用。该项目类型目前由中央 `platform-libraries` 登记治理，尚无独立的 `frontend-library` Profile。

## 已接受的实现边界

- `packages/` 保留为项目特有分区，用于说明各 npm 包的公开能力与迁移基准；它不替代通用的 `api/`、`architecture/` 或 `operations/` 分区。
- `@g2rain/platform/sub` 已在 Member 试点接入；应用继续拥有 Vue、Pinia、Router、qiankun Adapter、认证和业务资源加载。
- Admin Shell 已通过 `@g2rain/platform/main` 与 Member App 完成本地制品试点。具体宿主的迁移状态及历史验证范围见[接入就绪清单](../integration/readiness.md)。

## 待关闭项

- 为共享库发布固定中央架构快照，并把 `project.yaml` 的中央引用从试点分支切换到 Tag。
- 按版本记录候选制品在真实应用中的验证结果，覆盖独立模式、qiankun 生命周期、多实例和主题协作。
- 跟踪其他业务 App 的迁移及完整平台闭环。

这些事项不是对依赖方向的豁免；变更时仍须遵循 [依赖关系](dependencies.md) 与[公开契约](../api/public-contracts.md)。
