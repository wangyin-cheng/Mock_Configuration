<template>
  <div class="top-warp">
    <div class="image-main" @click="welcomeClick">
      <img alt="Vue logo" src="@assets/image/logo.png">
    </div>
  </div>
</template>

<script>
export default {
  name: 'TopComponents',
  methods: {
    welcomeClick() {
      this.$router.push('/welcome')
    }
  }
}
</script>

<style lang="less" scoped>
.top-warp {
  height: 50px;
  width: 100%;
  background: rgb(64, 158, 255);
  display: flex;
  justify-content: flex-start;
  align-items: center;

  .image-main {
    cursor: pointer;
    width: 220px;
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100%;
  }
}
</style>
