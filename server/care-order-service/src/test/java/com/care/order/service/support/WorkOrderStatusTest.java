package com.care.order.service.support;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 工单状态机单元测试。
 *
 * <p>这是最容易被改坏的一处：状态判断散落在派单/开始/完成/取消四个入口，
 * 任何一处写错都会让工单卡死或跳过环节。把它固化成测试，
 * 后续重构时能立刻发现回归。</p>
 */
class WorkOrderStatusTest {

    @Test
    @DisplayName("派单：只有待接单/已派单可以派给员工")
    void dispatchRules() {
        assertTrue(WorkOrderStatus.canDispatch(WorkOrderStatus.PENDING_ACCEPT));
        assertTrue(WorkOrderStatus.canDispatch(WorkOrderStatus.DISPATCHED));
        assertFalse(WorkOrderStatus.canDispatch(WorkOrderStatus.PENDING_ASSIGN));
        assertFalse(WorkOrderStatus.canDispatch(WorkOrderStatus.SERVING));
        assertFalse(WorkOrderStatus.canDispatch(WorkOrderStatus.COMPLETED));
        assertFalse(WorkOrderStatus.canDispatch(WorkOrderStatus.CANCELLED));
        assertFalse(WorkOrderStatus.canDispatch(null));
    }

    @Test
    @DisplayName("开始服务：只有已派单可以开工")
    void startRules() {
        assertTrue(WorkOrderStatus.canStart(WorkOrderStatus.DISPATCHED));
        assertFalse(WorkOrderStatus.canStart(WorkOrderStatus.PENDING_ACCEPT));
        assertFalse(WorkOrderStatus.canStart(WorkOrderStatus.SERVING));
        assertFalse(WorkOrderStatus.canStart(null));
    }

    @Test
    @DisplayName("完成：已派单或服务中都可以完成")
    void completeRules() {
        assertTrue(WorkOrderStatus.canComplete(WorkOrderStatus.DISPATCHED));
        assertTrue(WorkOrderStatus.canComplete(WorkOrderStatus.SERVING));
        assertFalse(WorkOrderStatus.canComplete(WorkOrderStatus.PENDING_ACCEPT));
        assertFalse(WorkOrderStatus.canComplete(WorkOrderStatus.COMPLETED));
    }

    @Test
    @DisplayName("取消：已取消/待评价/已完成都不能取消")
    void cancelRules() {
        assertTrue(WorkOrderStatus.canCancel(WorkOrderStatus.PENDING_ASSIGN));
        assertTrue(WorkOrderStatus.canCancel(WorkOrderStatus.PENDING_ACCEPT));
        assertTrue(WorkOrderStatus.canCancel(WorkOrderStatus.DISPATCHED));
        assertTrue(WorkOrderStatus.canCancel(WorkOrderStatus.SERVING));
        assertFalse(WorkOrderStatus.canCancel(WorkOrderStatus.PENDING_EVALUATE));
        assertFalse(WorkOrderStatus.canCancel(WorkOrderStatus.COMPLETED));
        assertFalse(WorkOrderStatus.canCancel(WorkOrderStatus.CANCELLED));
    }

    @Test
    @DisplayName("分配服务商：只有待分配/待接单可以分配或改派")
    void assignProviderRules() {
        assertTrue(WorkOrderStatus.canAssignProvider(WorkOrderStatus.PENDING_ASSIGN));
        assertTrue(WorkOrderStatus.canAssignProvider(WorkOrderStatus.PENDING_ACCEPT));
        assertFalse(WorkOrderStatus.canAssignProvider(WorkOrderStatus.DISPATCHED));
        assertFalse(WorkOrderStatus.canAssignProvider(WorkOrderStatus.SERVING));
        assertFalse(WorkOrderStatus.canAssignProvider(WorkOrderStatus.COMPLETED));
        assertFalse(WorkOrderStatus.canAssignProvider(WorkOrderStatus.CANCELLED));
    }

    @Test
    @DisplayName("进入服务商流程：1~5 需要兜底派单时间")
    void providerFlowRange() {
        assertTrue(WorkOrderStatus.inProviderFlow(WorkOrderStatus.PENDING_ACCEPT));
        assertTrue(WorkOrderStatus.inProviderFlow(WorkOrderStatus.COMPLETED));
        assertFalse(WorkOrderStatus.inProviderFlow(WorkOrderStatus.PENDING_ASSIGN));
        assertFalse(WorkOrderStatus.inProviderFlow(WorkOrderStatus.CANCELLED));
    }

    @Test
    @DisplayName("状态文案")
    void labels() {
        assertEquals("待分配", WorkOrderStatus.label(WorkOrderStatus.PENDING_ASSIGN));
        assertEquals("已取消", WorkOrderStatus.label(WorkOrderStatus.CANCELLED));
        assertEquals("未知", WorkOrderStatus.label(null));
    }
}
