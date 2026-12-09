<template>
  <div class="home-page-warp">
    <div class="toolbar">
      <div class="field">
        <label>关键字：</label>
        <el-input
          v-model="keyword"
          clearable
          :placeholder="keywordPlaceholder"
          @keyup.enter.native="handleSearch"
        />
      </div>
      <el-select
        v-if="viewMode === 'flat'"
        v-model="filterFileName"
        clearable
        filterable
        placeholder="全部文件"
        class="file-select"
      >
        <el-option v-for="file in files" :key="file.name" :label="fileLabel(file)" :value="file.name" />
      </el-select>
      <el-radio-group v-model="viewMode" size="medium" @change="handleViewMode">
        <el-radio-button label="file">按文件</el-radio-button>
        <el-radio-button label="flat">平铺</el-radio-button>
      </el-radio-group>
      <el-button type="primary" size="medium" :loading="loading" @click="handleSearch">查询</el-button>
      <el-button size="medium" @click="handleReset">重置</el-button>
    </div>
    <div class="data-dir" v-if="dataDir">数据目录：{{ dataDir }}</div>
    <div v-if="viewMode === 'file'" class="file-bar">
      <button type="button" class="file-card all" :class="{ on: !selectedFile }" @click="selectAll">
        <span class="file-name">全部文件</span>
        <span class="file-count">{{ allCount }} 条</span>
      </button>
      <el-input
        v-model="fileKeyword"
        class="file-filter"
        size="small"
        clearable
        placeholder="筛选文件"
      />
      <button
        v-show="fileOverflow"
        type="button"
        class="scroll-btn"
        :disabled="!canScrollLeft"
        @click="scrollFiles(-1)"
      >
        <i class="el-icon-arrow-left"></i>
      </button>
      <div class="file-scroll" ref="fileScroll" @scroll="updateFileScroll">
        <button
          v-for="file in visibleFiles"
          :key="file.name"
          type="button"
          class="file-card"
          :class="{ on: selectedFile === file.name }"
          :data-file="file.name"
          :title="file.name"
          @click="selectFile(file.name)"
        >
          <span class="file-name">{{ file.name }}</span>
          <span class="file-count">{{ file.count }} 条</span>
        </button>
        <div v-if="fileKeyword && !visibleFiles.length" class="file-empty">没有匹配的文件</div>
      </div>
      <button
        v-show="fileOverflow"
        type="button"
        class="scroll-btn"
        :disabled="!canScrollRight"
        @click="scrollFiles(1)"
      >
        <i class="el-icon-arrow-right"></i>
      </button>
      <span class="file-total">{{ files.length }} 个文件</span>
    </div>
    <el-alert
      v-if="listError"
      class="list-error"
      :title="listError"
      type="error"
      show-icon
      :closable="false"
    />
    <div class="table-top-button">
      <el-button type="primary" size="medium" @click="openEditor('create')">新增</el-button>
      <el-button type="primary" size="medium" :loading="reloading" @click="reload">重新加载</el-button>
    </div>
    <el-table
      :data="pageRecords"
      border
      row-key="rowKey"
      v-loading="loading"
      empty-text="暂无功能号配置"
      style="width: 100%"
    >
      <el-table-column align="center" prop="serialNum" label="序号" width="70" />
      <el-table-column align="center" prop="functionId" label="功能号" width="140" show-overflow-tooltip />
      <el-table-column prop="note" label="说明" min-width="140" show-overflow-tooltip />
      <el-table-column v-if="showFileColumn" prop="fileName" label="文件" min-width="140" show-overflow-tooltip />
      <el-table-column prop="inputSummary" label="入参" min-width="180" show-overflow-tooltip>
        <template slot-scope="scope">
          {{ scope.row.inputSummary || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="出参" width="130" align="center">
        <template slot-scope="scope">
          {{ scope.row.fieldCount || 0 }} 字段 / {{ scope.row.rowCount || 0 }} 行
        </template>
      </el-table-column>
      <el-table-column label="支持异常返回" width="120" align="center">
        <template slot-scope="scope">
          {{ scope.row.hasException ? '是' : '否' }}
        </template>
      </el-table-column>
      <el-table-column label="延时" width="90" align="center">
        <template slot-scope="scope">
          {{ scope.row.delay > 0 ? scope.row.delay + ' ms' : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160">
        <template slot-scope="scope">
          <el-button type="text" size="small" @click="openEditor('view', scope.row)">查看</el-button>
          <el-button type="text" size="small" @click="openEditor('edit', scope.row)">编辑</el-button>
          <el-button type="text" size="small" class="delete-button" @click="handleDelete(scope.row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      class="table-bottom-page"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
      :current-page="currentPage"
      :page-sizes="[5, 10, 20, 50]"
      :page-size="pageSize"
      layout="total, sizes, prev, pager, next"
      :total="total"
    />
    <function-editor
      :visible.sync="editor.visible"
      :mode="editor.mode"
      :file-name="editor.fileName"
      :record-index="editor.recordIndex"
      :files="fileNames"
      @saved="fetchList"
    />
  </div>
</template>

<script>
import FunctionEditor from '@components/functionEditor';

const VIEW_MODE_KEY = 'mock-configuration.listViewMode';

function readStoredViewMode() {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'file' ? 'file' : 'flat';
  } catch (e) {
    return 'flat';
  }
}

export default {
  name: 'HomeView',
  components: { FunctionEditor },
  data() {
    return {
      records: [],
      files: [],
      total: 0,
      dataDir: '',
      keyword: '',
      filterFileName: '',
      selectedFile: '',
      fileKeyword: '',
      viewMode: readStoredViewMode(),
      currentPage: 1,
      pageSize: 10,
      loading: false,
      reloading: false,
      listError: '',
      fetchToken: 0,
      fileOverflow: false,
      canScrollLeft: false,
      canScrollRight: false,
      editor: {
        visible: false,
        mode: 'create',
        fileName: '',
        recordIndex: 0
      }
    };
  },
  computed: {
    showFileColumn() {
      return this.viewMode === 'flat' || !this.selectedFile;
    },
    keywordPlaceholder() {
      return this.viewMode === 'file' && this.selectedFile
        ? '功能号、说明或入参'
        : '功能号、说明或文件名';
    },
    fileNames() {
      return this.files.map((file) => file.name);
    },
    allCount() {
      return this.files.reduce((sum, file) => sum + (file.count || 0), 0);
    },
    visibleFiles() {
      const key = (this.fileKeyword || '').trim().toLowerCase();
      if (!key) return this.files;
      return this.files.filter((file) => file.name.toLowerCase().indexOf(key) !== -1);
    },
    pageRecords() {
      const start = (this.currentPage - 1) * this.pageSize;
      return this.records.map((item, index) => ({
        ...item,
        serialNum: start + index + 1,
        rowKey: `${item.fileName}#${item.index}`
      }));
    }
  },
  watch: {
    fileKeyword() {
      this.$nextTick(this.refreshFileScroll);
    },
    visibleFiles() {
      this.$nextTick(this.refreshFileScroll);
    }
  },
  mounted() {
    this.fetchList();
    window.addEventListener('resize', this.updateFileScroll);
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.updateFileScroll);
  },
  methods: {
    fileLabel(file) {
      return `${file.name}（${file.count || 0}）`;
    },
    activeFileName() {
      if (this.viewMode === 'file') return this.selectedFile || '';
      return this.filterFileName || '';
    },
    saveViewMode(mode) {
      try {
        window.localStorage.setItem(VIEW_MODE_KEY, mode === 'file' ? 'file' : 'flat');
      } catch (e) {
        // 隐私模式或配额不足时，这次选择只在当前页面生效。
      }
    },
    fetchList() {
      const data = {
        page: this.currentPage,
        pageSize: this.pageSize
      };
      const keyword = (this.keyword || '').trim();
      if (keyword) data.keyword = keyword;
      const fileName = this.activeFileName();
      if (fileName) data.fileName = fileName;
      this.loading = true;
      this.listError = '';
      this.fetchToken += 1;
      const token = this.fetchToken;
      return this.$services.functionList({
        method: 'get',
        data
      }).then((res) => {
        if (token !== this.fetchToken) return;
        if (!res || res.success === false) {
          this.records = [];
          this.files = [];
          this.total = 0;
          this.dataDir = '';
          this.listError = (res && res.message) || '查询失败';
          return;
        }
        const payload = res.data || {};
        this.dataDir = payload.dataDir || '';
        this.files = (payload.files || []).map((file) => {
          if (typeof file === 'string') return { name: file, count: 0 };
          return { name: file.name, count: file.count || 0 };
        });
        this.records = payload.records || [];
        this.total = payload.total || 0;
        if (this.viewMode === 'file' && this.selectedFile
            && !this.files.some((file) => file.name === this.selectedFile)) {
          this.selectedFile = '';
          this.currentPage = 1;
          this.fetchList();
          return;
        }
        const maxPage = Math.max(1, Math.ceil(this.total / this.pageSize) || 1);
        if (this.currentPage > maxPage) {
          this.currentPage = maxPage;
          this.fetchList();
        }
      }).catch((err) => {
        if (token !== this.fetchToken) return;
        this.records = [];
        this.total = 0;
        this.listError = (err && err.message) || '查询失败';
      }).then(() => {
        if (token !== this.fetchToken) return;
        this.loading = false;
        this.$nextTick(this.refreshFileScroll);
      });
    },
    handleSearch() {
      this.currentPage = 1;
      this.fetchList();
    },
    handleReset() {
      this.keyword = '';
      this.filterFileName = '';
      this.selectedFile = '';
      this.fileKeyword = '';
      this.currentPage = 1;
      this.fetchList();
    },
    handleViewMode(mode) {
      this.saveViewMode(mode);
      this.currentPage = 1;
      if (mode === 'file') {
        this.selectedFile = this.filterFileName || '';
      } else {
        this.filterFileName = '';
      }
      this.fetchList();
    },
    selectAll() {
      if (!this.selectedFile) return;
      this.selectedFile = '';
      this.currentPage = 1;
      this.fetchList();
    },
    selectFile(name) {
      if (this.selectedFile === name) return;
      this.selectedFile = name;
      this.currentPage = 1;
      this.fetchList();
      this.$nextTick(this.scrollSelectedIntoView);
    },
    handleSizeChange(size) {
      this.pageSize = size;
      this.currentPage = 1;
      this.fetchList();
    },
    handleCurrentChange(page) {
      this.currentPage = page;
      this.fetchList();
    },
    openEditor(mode, row) {
      this.editor.mode = mode;
      if (row) {
        this.editor.fileName = row.fileName;
        this.editor.recordIndex = row.index;
      } else {
        this.editor.fileName = this.viewMode === 'file' ? this.selectedFile : (this.filterFileName || '');
        this.editor.recordIndex = 0;
      }
      this.editor.visible = true;
    },
    handleDelete(row) {
      const label = row.functionId || '该记录';
      this.$confirm(
        `确认删除功能号 ${label}（${row.fileName} 索引 ${row.index}）？删除后同文件中后续记录的索引会前移。`,
        '删除确认',
        {
          type: 'warning',
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          confirmButtonClass: 'el-button--danger'
        }
      ).then(() => {
        return this.$services.functionDelete({
          method: 'delete',
          data: {
            fileName: row.fileName,
            index: row.index
          }
        });
      }).then((res) => {
        if (!res || res.success === false) {
          this.$message.error((res && res.message) || '删除失败');
          return;
        }
        this.$notify({
          title: '成功',
          message: res.message || '已删除并生效',
          type: 'success',
          duration: 3000
        });
        this.fetchList();
      }).catch((err) => {
        if (err === 'cancel' || err === 'close') return;
        this.$message.error((err && err.message) || '删除失败');
      });
    },
    reload() {
      this.reloading = true;
      this.$services.reload({
        method: 'get',
        dataType: 'text'
      }).then((res) => {
        const message = typeof res === 'string' && res ? res : '重新加载成功';
        this.$notify({
          title: '成功',
          message,
          type: 'success',
          duration: 3000
        });
        this.fetchList();
      }).catch((err) => {
        const message = typeof err === 'string' ? err : ((err && err.message) || '重新加载失败');
        this.$message.error(message);
      }).then(() => {
        this.reloading = false;
      });
    },
    scrollFiles(direction) {
      const el = this.$refs.fileScroll;
      if (!el) return;
      el.scrollBy({ left: direction * 240, behavior: 'smooth' });
    },
    updateFileScroll() {
      const el = this.$refs.fileScroll;
      if (!el || this.viewMode !== 'file') {
        this.fileOverflow = false;
        this.canScrollLeft = false;
        this.canScrollRight = false;
        return;
      }
      this.fileOverflow = el.scrollWidth > el.clientWidth + 1;
      this.canScrollLeft = el.scrollLeft > 1;
      this.canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    },
    refreshFileScroll() {
      this.updateFileScroll();
      this.scrollSelectedIntoView();
    },
    scrollSelectedIntoView() {
      const el = this.$refs.fileScroll;
      if (!el || !this.selectedFile) return;
      const cards = el.querySelectorAll('.file-card');
      for (let i = 0; i < cards.length; i += 1) {
        if (cards[i].getAttribute('data-file') === this.selectedFile) {
          cards[i].scrollIntoView({ inline: 'nearest', block: 'nearest' });
          this.updateFileScroll();
          return;
        }
      }
    }
  }
};
</script>

<style lang="less" scoped>
.home-page-warp {
  height: 100%;
  overflow: auto;
  padding: 16px;
  box-sizing: border-box;

  .toolbar {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }

  .field {
    display: flex;
    align-items: center;
    width: 360px;
    flex-shrink: 0;

    label {
      width: 70px;
      flex-shrink: 0;
    }

    .el-input {
      flex: 1;
    }
  }

  .file-select {
    width: 240px;
    flex-shrink: 0;
  }

  .table-top-button {
    margin-bottom: 10px;
  }

  .table-bottom-page {
    margin-top: 10px;
    text-align: right;
  }

  .data-dir {
    margin-bottom: 10px;
    color: #909399;
    font-size: 12px;
    line-height: 1.5;
    word-break: break-all;
  }

  .file-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    min-width: 0;
  }

  .file-filter {
    width: 160px;
    flex-shrink: 0;
  }

  .file-scroll {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .file-card {
    font-family: inherit;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    flex-shrink: 0;
    height: 52px;
    min-width: 132px;
    max-width: 220px;
    padding: 0 12px;
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    background: #fff;
    cursor: pointer;
    text-align: left;

    .file-name {
      max-width: 100%;
      color: #303133;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .file-count {
      margin-top: 2px;
      color: #909399;
      font-size: 12px;
      line-height: 1.3;
    }

    &.on {
      border-color: #409eff;
      background: #ecf5ff;
      box-shadow: inset 3px 0 0 #409eff;

      .file-name {
        color: #409eff;
      }
    }
  }

  .file-card.all .file-name {
    font-weight: 500;
  }

  .scroll-btn {
    font-family: inherit;
    width: 28px;
    height: 52px;
    flex-shrink: 0;
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    background: #fff;
    color: #606266;
    cursor: pointer;

    &:disabled {
      color: #c0c4cc;
      cursor: not-allowed;
    }
  }

  .file-empty {
    color: #909399;
    font-size: 13px;
    white-space: nowrap;
  }

  .file-total {
    flex-shrink: 0;
    color: #909399;
    font-size: 12px;
  }

  .list-error {
    margin-bottom: 10px;
  }

  .delete-button {
    color: #f56c6c;
  }
}
</style>
