<template>
  <div class="home-page-warp">
    <el-row class="search-row" :gutter="12">
      <el-col :span="8" class="col-span-search">
        <label>关键字：</label>
        <div class="search-control">
          <el-input
            v-model="keyword"
            clearable
            placeholder="功能号、说明或文件名"
            @keyup.enter.native="handleSearch"
          />
        </div>
      </el-col>
      <el-col :span="8" class="col-span-search">
        <label>文件：</label>
        <div class="search-control">
          <el-select v-model="filterFileName" clearable filterable placeholder="全部文件" style="width: 100%">
            <el-option v-for="file in files" :key="file" :label="file" :value="file" />
          </el-select>
        </div>
      </el-col>
      <el-col :span="8" class="search-button">
        <el-button type="primary" size="medium" :loading="loading" @click="handleSearch">查询</el-button>
        <el-button size="medium" @click="handleReset">重置</el-button>
      </el-col>
    </el-row>
    <div class="data-dir" v-if="dataDir">数据目录：{{ dataDir }}</div>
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
      <el-table-column prop="fileName" label="文件" min-width="140" show-overflow-tooltip />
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
      :total="records.length"
    />
    <function-editor
      :visible.sync="editor.visible"
      :mode="editor.mode"
      :file-name="editor.fileName"
      :record-index="editor.recordIndex"
      :files="files"
      @saved="fetchList"
    />
  </div>
</template>

<script>
import FunctionEditor from '@components/functionEditor';

export default {
  name: 'HomeView',
  components: { FunctionEditor },
  data() {
    return {
      records: [],
      files: [],
      dataDir: '',
      keyword: '',
      filterFileName: '',
      currentPage: 1,
      pageSize: 10,
      loading: false,
      reloading: false,
      listError: '',
      editor: {
        visible: false,
        mode: 'create',
        fileName: '',
        recordIndex: 0
      }
    };
  },
  computed: {
    pageRecords() {
      const start = (this.currentPage - 1) * this.pageSize;
      return this.records.slice(start, start + this.pageSize).map((item, index) => ({
        ...item,
        serialNum: start + index + 1,
        rowKey: `${item.fileName}#${item.index}`
      }));
    }
  },
  mounted() {
    this.fetchList();
  },
  methods: {
    fetchList() {
      const data = {};
      const keyword = (this.keyword || '').trim();
      if (keyword) data.keyword = keyword;
      if (this.filterFileName) data.fileName = this.filterFileName;
      this.loading = true;
      this.listError = '';
      return this.$services.functionList({
        method: 'get',
        data
      }).then((res) => {
        if (!res || res.success === false) {
          this.records = [];
          this.files = [];
          this.dataDir = '';
          this.listError = (res && res.message) || '查询失败';
          return;
        }
        const payload = res.data || {};
        this.dataDir = payload.dataDir || '';
        this.files = payload.files || [];
        this.records = payload.records || [];
        const maxPage = Math.max(1, Math.ceil(this.records.length / this.pageSize) || 1);
        if (this.currentPage > maxPage) this.currentPage = maxPage;
      }).catch((err) => {
        this.records = [];
        this.listError = (err && err.message) || '查询失败';
      }).then(() => {
        this.loading = false;
      });
    },
    handleSearch() {
      this.currentPage = 1;
      this.fetchList();
    },
    handleReset() {
      this.keyword = '';
      this.filterFileName = '';
      this.currentPage = 1;
      this.fetchList();
    },
    handleSizeChange(size) {
      this.pageSize = size;
      this.currentPage = 1;
    },
    handleCurrentChange(page) {
      this.currentPage = page;
    },
    openEditor(mode, row) {
      this.editor.mode = mode;
      this.editor.fileName = row ? row.fileName : '';
      this.editor.recordIndex = row ? row.index : 0;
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

  .table-top-button {
    margin-bottom: 10px;
  }

  .table-bottom-page {
    margin-top: 10px;
    text-align: right;
  }

  .search-row {
    margin-bottom: 10px;
  }

  .data-dir {
    margin-bottom: 10px;
    color: #909399;
    font-size: 12px;
    line-height: 1.5;
    word-break: break-all;
  }

  .list-error {
    margin-bottom: 10px;
  }

  .search-button {
    text-align: right;
  }

  .col-span-search {
    display: flex;
    align-items: center;

    label {
      min-width: 70px;
    }
  }

  .search-control {
    flex: 1;
    min-width: 0;
  }

  .delete-button {
    color: #f56c6c;
  }
}
</style>
