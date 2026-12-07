<template>
  <div id="app">
    <TopComponents />
    <div class="app-main">
      <div class="menu-warp">
        <NavMenu />
      </div>
      <div class="router-main">
        <div class="view">
          <router-view/>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
import TopComponents from '@components/topComponents/top'
import NavMenu from '@components/appMenu'
export default {
  components: {
    TopComponents,
    NavMenu
  }
}
</script>
<style lang="less" scoped>
.app-main {
  display: flex;
  width: 100%;
  height: calc(100% - 50px);
  box-sizing: border-box;

  .menu-warp {
    width: 220px;
    height: 100%;
    flex-shrink: 0;
    background: white;
  }

  .router-main {
    flex: 1;
    min-width: 0;
    height: 100%;
    background: #f0f2f5;
    padding: 10px;
    box-sizing: border-box;

    .view {
      background: white;
      border-radius: 8px;
      height: 100%;
    }
  }
}
</style>
