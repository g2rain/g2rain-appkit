# G2rain Appkit 文档

本目录记录 `g2rain-appkit` 作为 G2rain Supporting Library 的公共 API、架构边界、开发和发布规则。它不采用业务 App Profile；组织级角色和跨仓库契约以中央 [平台共享库登记](https://github.com/g2rain/g2rain/blob/feature/g2rain-architectur-init/docs/architecture/platform-libraries/g2rain-appkit.md) 为准，本仓库维护实现、验证和接入细节。

## 当前状态

按仓库发布记录，四个公共包已发布至 `1.0.1`，对应版本的 App / Shell Template 和 CLI 已默认接入。Admin Shell 与 Member App 的本地制品联调记录见[接入就绪清单](integration/readiness.md)。当前源码版本为 `1.1.0`，主要增加通用列表页和自适应查询表单。[项目元数据](project.yaml)记录发布状态。

## 从使用场景进入

- 搭建业务列表页时，从 `@g2rain/ui` 导入 `ListPage`，配置查询字段、数据列与行操作，并提供返回 `{ records, total }` 的分页函数。已有列表容器可单独使用 `AdaptiveQueryForm`。[列表页接入说明](packages/list-page.md)
- 数据组件通过应用注入组织、字典和权限 Provider。请求、认证与会话通过应用组合根装配。[平台数据组件](packages/platform-data-components.md) · [HTTP 与 Runtime 契约](packages/http-runtime-contract.md)
- 主壳通过 Platform Main 管理公开 props 和定向消息。子应用通过 Platform Sub 管理每个实例的能力生命周期。[主壳接入](integration/main.md) · [子应用接入](integration/app.md)

## 阅读路径

1. [项目事实](project.yaml)：仓库身份、公共包、中央登记和验证状态。
2. [总体架构](architecture/overview.md)、[依赖关系](architecture/dependencies.md)与[架构偏差](architecture/deviations.md)。
3. [公开契约](api/public-contracts.md)与[包设计](packages/README.md)。
4. [本仓开发规范](development/repository-conventions.md)、[完成定义](development/definition-of-done.md)；消费方见[接入就绪清单](integration/readiness.md)。
5. [运维与发布](operations/publishing.md)、[故障排查](operations/troubleshooting.md)及[安全边界](security/security-boundaries.md)。
6. [架构决策](decisions/README.md)、[需求状态](requirements/README.md)和[应用迁移](migration/application-migration.md)。

## 专题入口

- [Platform Main/Sub 方案](architecture/platform-framework.md)
- [主题与微应用协作](architecture/theme-and-micro-app.md)
- [接入手册](integration/README.md)：[Main Shell](integration/main.md)、[业务 App](integration/app.md)、[就绪清单](integration/readiness.md)
- 中央 [Main Shell 契约](https://github.com/g2rain/g2rain/blob/main/docs/architecture/profiles/frontend-shell/main-shell-contract.md)：AI / 生成器实现主应用时的不变式与完成检查（与本仓接入手册分工）
- [Main Shell AI Coding 提示词](integration/main-shell-generation-prompt.md)：可复制给助手的生成/改造提示词（派生自生成契约）
- [构建、制品与测试契约](development/build-and-test-contract.md)
- [v1.1.0 发布说明](operations/releases/v1.1.0.md)
- [HTTP 与 Runtime 契约](packages/http-runtime-contract.md)
- [平台数据组件与 Provider](packages/platform-data-components.md)

## 包快速入口

- [`@g2rain/theme`](../packages/theme/README.md)
- [`@g2rain/ui`](../packages/ui/README.md)
- [`@g2rain/http`](../packages/http/README.md)
- [`@g2rain/platform`](../packages/platform/README.md)
