<template>
  <el-menu :default-active="activePath" router>
    <el-menu-item index="/home">
      <i class="el-icon-document"></i>
      <span>接口列表</span>
    </el-menu-item>
    <el-menu-item index="/files">
      <i class="el-icon-folder"></i>
      <span>文件管理</span>
    </el-menu-item>
  </el-menu>
</template>

<script>
export default {
  name: 'NavMenu',
  computed: {
    activePath() {
      return this.$route.path
    }
  }
}
</script>
