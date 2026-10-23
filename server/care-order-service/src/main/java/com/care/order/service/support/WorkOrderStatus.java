package com.care.order.service.support;

/**
 * 工单状态常量与状态机规则。
 *
 * <p>原先 0~6 这些魔法数字散落在 {@code WorkOrderService} 的 20 多处判断里
 * （{@code setStatus(1)}、{@code status >= 2 && status <= 5}），
 * 改一个状态含义要全文搜索，且容易出现「某处忘了同步」的漏判。
 * 集中到这里之后，状态流转规则只有一份，且可以被单元测试直接覆盖。</p>
 *
 * <pre>
 *  0 待分配 ──assignProvider──▶ 1 待接单 ──dispatch──▶ 2 已派单 ──start──▶ 3 服务中 ──complete──▶ 4 待评价 ──评价──▶ 5 已完成
 *        └────────────────────────── cancel ──────────────────────────▶ 6 已取消
 * </pre>
 */
public final class WorkOrderStatus {

    /** 待分配：发布需求，等平台运营分配服务商 */
    public static final int PENDING_ASSIGN = 0;

    /** 待接单：已确定服务商（预约已上架服务自动派单 / 平台已分配） */
    public static final int PENDING_ACCEPT = 1;

    /** 已派单：服务商已把工单派给具体服务人员 */
    public static final int DISPATCHED = 2;

    /** 服务中 */
    public static final int SERVING = 3;

    /** 待评价：服务已完成，等用户评价 */
    public static final int PENDING_EVALUATE = 4;

    /** 已完成：用户已评价 */
    public static final int COMPLETED = 5;

    /** 已取消 */
    public static final int CANCELLED = 6;

    private WorkOrderStatus() {
    }

    /**
     * 是否允许派单（派给员工）：待接单 / 已派单（改派）
     */
    public static boolean canDispatch(Integer status) {
        return status != null && (status == PENDING_ACCEPT || status == DISPATCHED);
    }

    /**
     * 是否允许开始服务：只有「已派单」才能开工
     */
    public static boolean canStart(Integer status) {
        return status != null && status == DISPATCHED;
    }

    /**
     * 是否允许完成服务：已派单或服务中
     */
    public static boolean canComplete(Integer status) {
        return status != null && (status == DISPATCHED || status == SERVING);
    }

    /**
     * 是否允许取消：未完结的单才可取消（已取消 / 待评价 / 已完成 一律拒绝）
     */
    public static boolean canCancel(Integer status) {
        return status != null && status != CANCELLED
                && status != PENDING_EVALUATE && status != COMPLETED;
    }

    /**
     * 是否允许平台分配/改派服务商：待分配 或 待接单（服务商已接单后需先协商取消）
     */
    public static boolean canAssignProvider(Integer status) {
        return status != null && (status == PENDING_ASSIGN || status == PENDING_ACCEPT);
    }

    /**
     * 是否已进入服务商流程（派单时间兜底用）
     */
    public static boolean inProviderFlow(Integer status) {
        return status != null && status >= PENDING_ACCEPT && status <= COMPLETED;
    }

    /**
     * 状态中文名（日志文案用）
     */
    public static String label(Integer status) {
        if (status == null) {
            return "未知";
        }
        switch (status) {
            case PENDING_ASSIGN:
                return "待分配";
            case PENDING_ACCEPT:
                return "待接单";
            case DISPATCHED:
                return "已派单";
            case SERVING:
                return "服务中";
            case PENDING_EVALUATE:
                return "待评价";
            case COMPLETED:
                return "已完成";
            case CANCELLED:
                return "已取消";
            default:
                return "未知(" + status + ")";
        }
    }
}
