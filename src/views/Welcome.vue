<template>
  <div class="welcome-page">
    <h1>欢迎使用柜台 Mock 服务管理台</h1>
    <p>在这里维护柜台功能号的 mock 数据。新增、修改和删除保存后立即生效。</p>
    <el-button type="primary" @click="goList">进入接口列表</el-button>
  </div>
</template>

<script>
export default {
  // eslint-disable-next-line vue/multi-word-component-names
  name: 'Welcome',
  methods: {
    goList() {
      this.$router.push('/home')
    }
  }
}
</script>

<style scoped lang="less">
.welcome-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 40px 24px;

  h1 {
    margin: 0 0 16px;
    font-size: 28px;
    font-weight: 600;
    color: #303133;
  }

  p {
    margin: 0 0 28px;
    max-width: 520px;
    font-size: 14px;
    line-height: 1.8;
    text-align: center;
    color: #606266;
  }
}
</style>
