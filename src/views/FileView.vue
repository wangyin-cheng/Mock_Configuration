<template>
  <div class="file-page">
    <div class="toolbar">
      <div class="field">
        <label>关键字：</label>
        <el-input
          v-model="keyword"
          clearable
          placeholder="文件名，例如 otc"
          @keyup.enter.native="handleSearch"
        />
      </div>
      <el-select v-model="status" clearable placeholder="全部状态" class="status-select">
        <el-option label="可加载" value="ok" />
        <el-option label="部分忽略" value="warn" />
        <el-option label="无法解析" value="bad" />
      </el-select>
      <el-button type="primary" size="medium" :loading="loading" @click="handleSearch">查询</el-button>
      <el-button size="medium" @click="handleReset">重置</el-button>
    </div>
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
      <el-button type="primary" size="medium" @click="openCreate">新增</el-button>
      <el-button size="medium" :loading="loading" @click="fetchList">刷新</el-button>
    </div>
    <el-table
      :data="pageRecords"
      border
      row-key="name"
      v-loading="loading"
      empty-text="暂无 mock 文件"
      style="width: 100%"
    >
      <el-table-column align="center" prop="serialNum" label="序号" width="70" />
      <el-table-column prop="name" label="文件名" min-width="180" show-overflow-tooltip />
      <el-table-column label="功能号" width="130" align="center">
        <template slot-scope="scope">{{ countText(scope.row) }}</template>
      </el-table-column>
      <el-table-column label="大小" width="100" align="center">
        <template slot-scope="scope">{{ formatSize(scope.row.size) }}</template>
      </el-table-column>
      <el-table-column prop="modifiedTime" label="修改时间" width="160" align="center" />
      <el-table-column label="加载状态" width="120" align="center">
        <template slot-scope="scope">
          <el-tag v-if="scope.row.status === 'ok'" type="success" size="small">可加载</el-tag>
          <el-tag v-else-if="scope.row.status === 'warn'" type="warning" size="small">部分忽略</el-tag>
          <el-tag v-else type="danger" size="small">无法解析</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160">
        <template slot-scope="scope">
          <el-button type="text" size="small" @click="openView(scope.row)">查看</el-button>
          <el-button type="text" size="small" @click="openEdit(scope.row)">编辑</el-button>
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
      :total="files.length"
    />

    <el-dialog
      :title="'查看 ' + view.name"
      :visible.sync="view.visible"
      width="920px"
      top="5vh"
      append-to-body
      :close-on-click-modal="false"
      @opened="onEditorOpened('view')"
    >
      <div v-loading="view.loading">
        <div class="meta">{{ viewMeta }}</div>
        <div class="text-search">
          <el-input
            ref="viewFind"
            v-model="view.query"
            size="small"
            clearable
            placeholder="查找文本"
            @input="onQueryInput('view')"
            @keyup.enter.native="onFindEnter('view', $event)"
          />
          <span class="find-count">{{ findLabel('view') }}</span>
          <el-button size="small" :disabled="!view.findTotal" @click="findStep('view', -1)">上一个</el-button>
          <el-button size="small" :disabled="!view.findTotal" @click="findStep('view', 1)">下一个</el-button>
        </div>
        <codemirror
          ref="viewCm"
          class="xml-editor"
          :value="view.content"
          :options="viewOptions"
        />
      </div>
      <span slot="footer">
        <el-button size="medium" @click="view.visible = false">关闭</el-button>
        <el-button type="primary" size="medium" :disabled="view.loading" @click="editFromView">编辑</el-button>
      </span>
    </el-dialog>

    <el-dialog
      :title="edit.creating ? '新增文件' : ('编辑 ' + edit.name)"
      :visible.sync="edit.visible"
      width="1080px"
      top="4vh"
      append-to-body
      :close-on-click-modal="false"
      @opened="onEditorOpened('edit')"
      @closed="clearCheckTimer"
    >
      <div v-loading="edit.loading">
        <div class="name-row">
          <label>文件名</label>
          <el-input v-model="edit.name" :readonly="!edit.creating" />
        </div>
        <p class="help">{{ edit.creating
          ? '新文件名可以带子目录。创建前先通过校验，通过后才会写入数据目录。'
          : '只改当前文件内容。保存前必须通过格式校验，避免重新加载时整份数据被丢掉。' }}</p>
        <div class="editor-split">
          <div class="code-column">
            <div class="text-search">
              <el-input
                ref="editFind"
                v-model="edit.query"
                size="small"
                clearable
                placeholder="查找文本"
                @input="onQueryInput('edit')"
                @keyup.enter.native="onFindEnter('edit', $event)"
              />
              <span class="find-count">{{ findLabel('edit') }}</span>
              <el-button size="small" :disabled="!edit.findTotal" @click="findStep('edit', -1)">上一个</el-button>
              <el-button size="small" :disabled="!edit.findTotal" @click="findStep('edit', 1)">下一个</el-button>
            </div>
            <codemirror
              ref="editCm"
              class="xml-editor"
              v-model="edit.content"
              :options="editOptions"
            />
          </div>
          <div class="result">
            <h3>校验结果</h3>
            <p v-if="formatIssue" class="err">{{ formatIssue.message }}</p>
            <p v-if="checking" class="pending">正在校验内容规则...</p>
            <template v-else-if="check">
              <p v-if="check.passed && !formatIssue" class="pass">{{ check.warnings.length
                ? '可以保存，将加载 ' + check.loaded + ' 个功能号。保存后立即刷新内存缓存。'
                : '校验通过，将加载 ' + check.loaded + ' 个功能号。保存后立即刷新内存缓存。' }}</p>
              <ul v-if="contentErrors.length || check.warnings.length">
                <li v-for="(item, index) in contentErrors" :key="'err' + index" class="err">{{ item }}</li>
                <li v-for="(item, index) in check.warnings" :key="'warn' + index" class="warn">{{ item }}</li>
              </ul>
              <div class="check-list">
                <div v-for="item in shownChecks" :key="item.key">
                  <i class="dot" :class="item.state"></i>{{ item.label }}
                </div>
              </div>
            </template>
            <p v-else-if="!formatIssue" class="pending">尚未校验</p>
          </div>
        </div>
      </div>
      <span slot="footer">
        <el-button size="medium" :loading="checking" @click="validateNow(false)">校验</el-button>
        <el-button size="medium" @click="edit.visible = false">取消</el-button>
        <el-button type="primary" size="medium" :disabled="saveDisabled" :loading="saving" @click="handleSave">保存</el-button>
      </span>
    </el-dialog>

    <el-dialog
      title="新增文件"
      :visible.sync="create.visible"
      width="520px"
      append-to-body
      :close-on-click-modal="false"
    >
      <div class="name-row">
        <label>文件名</label>
        <el-input v-model="create.name" placeholder="otc/login.xml" />
      </div>
      <p class="help">相对数据目录。可不写 .xml，不能包含 ..、: 或 //。已存在的文件不能重复新建。</p>
      <div class="name-row template-label"><label>初始内容</label></div>
      <div class="templates">
        <button type="button" class="tpl" :class="{ on: create.template === 'blank' }" @click="create.template = 'blank'">
          <b>空白 data</b>
          <span>只有根节点，适合从零写</span>
        </button>
        <button type="button" class="tpl" :class="{ on: create.template === 'sample' }" @click="create.template = 'sample'">
          <b>功能号示例</b>
          <span>带一条可加载的 function</span>
        </button>
      </div>
      <span slot="footer">
        <el-button size="medium" @click="create.visible = false">取消</el-button>
        <el-button type="primary" size="medium" @click="createAndEdit">创建并编辑</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import { codemirror } from 'vue-codemirror';
import 'codemirror/lib/codemirror.css';
import 'codemirror/mode/xml/xml';
import 'codemirror/addon/search/searchcursor';
import 'codemirror/addon/lint/lint.css';
import 'codemirror/addon/lint/lint';
import { inspectXml, registerXmlLint } from '@/utils/xmlFormat';

registerXmlLint();

const BLANK = '<?xml version="1.0" encoding="UTF-8"?>\n<data>\n</data>\n';
const SAMPLE = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<data>',
  '    <function id="331100" note="登录">',
  '        <request>',
  '            <item name="account_content" value="23300263" note=""/>',
  '        </request>',
  '        <response>',
  '            <fields>',
  '                <field no="1" name="client_id" note=""/>',
  '            </fields>',
  '            <out>',
  '                <row>',
  '                    <item no="1" value="100020221123" note=""/>',
  '                </row>',
  '            </out>',
  '        </response>',
  '    </function>',
  '</data>',
  ''
].join('\n');

const VIEW_OPTIONS = {
  mode: 'xml',
  readOnly: true,
  lineNumbers: true,
  lineWrapping: false,
  tabSize: 4,
  indentUnit: 4,
  spellcheck: false,
  gutters: ['CodeMirror-lint-markers', 'CodeMirror-linenumbers'],
  lint: true
};

export default {
  name: 'FileView',
  components: { codemirror },
  data() {
    return {
      files: [],
      dataDir: '',
      keyword: '',
      status: '',
      currentPage: 1,
      pageSize: 10,
      loading: false,
      listError: '',
      fetchToken: 0,
      checking: false,
      saving: false,
      check: null,
      checkToken: 0,
      checkTimer: null,
      suspendCheck: false,
      view: {
        visible: false,
        loading: false,
        name: '',
        content: '',
        query: '',
        findIndex: -1,
        findTotal: 0,
        size: 0,
        count: 0,
        skipped: 0,
        status: 'ok'
      },
      edit: {
        visible: false,
        loading: false,
        creating: false,
        name: '',
        content: '',
        query: '',
        findIndex: -1,
        findTotal: 0
      },
      create: {
        visible: false,
        name: '',
        template: 'blank'
      },
      viewOptions: VIEW_OPTIONS
    };
  },
  computed: {
    pageRecords() {
      const start = (this.currentPage - 1) * this.pageSize;
      return this.files.slice(start, start + this.pageSize).map((file, index) => ({
        ...file,
        serialNum: start + index + 1
      }));
    },
    editOptions() {
      return {
        mode: 'xml',
        readOnly: this.saving,
        lineNumbers: true,
        lineWrapping: false,
        tabSize: 4,
        indentUnit: 4,
        spellcheck: false,
        gutters: ['CodeMirror-lint-markers', 'CodeMirror-linenumbers'],
        lint: true
      };
    },
    formatIssue() {
      if (!this.edit.visible) return null;
      return inspectXml(this.edit.content);
    },
    contentErrors() {
      const errors = (this.check && this.check.errors) || [];
      if (!this.formatIssue) return errors;
      return errors.filter((item) => item.indexOf('XML 无法解析') === -1);
    },
    shownChecks() {
      const checks = (this.check && this.check.checks) || [];
      if (!this.formatIssue) return checks;
      return checks.map((item) => (item.key === 'xml' ? { ...item, state: 'err' } : item));
    },
    viewMeta() {
      return `UTF-8 · ${this.formatSize(this.view.size)} · ${this.countText(this.view)} 条功能号 · 只读，可复制`;
    },
    saveDisabled() {
      return this.edit.loading || this.checking || this.saving || !!this.formatIssue
        || !this.check || !this.check.passed;
    }
  },
  watch: {
    'view.content'() {
      this.$nextTick(() => this.syncEditorSearch('view', true));
    },
    'edit.content'() {
      this.onEditChanged();
      if (!this.suspendCheck) this.edit.findIndex = -1;
      this.$nextTick(() => this.syncEditorSearch('edit', false));
    },
    'edit.loading'(loading) {
      if (!loading) this.$nextTick(() => this.onEditorOpened('edit'));
    },
    check() {
      this.$nextTick(() => this.markErrorLine());
    },
    formatIssue(issue, previous) {
      this.$nextTick(() => {
        this.markErrorLine();
        if (!issue || (previous && previous.line === issue.line)) return;
        const cm = this.editorOf('edit');
        if (!cm || cm.getCursor().line + 1 === issue.line) return;
        cm.scrollIntoView({ line: issue.line - 1, ch: 0 }, 80);
      });
    },
    'edit.name'() {
      if (this.edit.creating) this.onEditChanged();
    }
  },
  created() {
    this.searchMarks = { view: [], edit: [] };
    this.searchRanges = { view: [], edit: [] };
    this.errorLineIndex = -1;
  },
  mounted() {
    this.fetchList();
    window.addEventListener('keydown', this.onFindShortcut);
  },
  beforeDestroy() {
    this.clearCheckTimer();
    window.removeEventListener('keydown', this.onFindShortcut);
  },
  methods: {
    countText(file) {
      if (!file || file.status === 'bad') return '0';
      if (file.skipped) return `${file.count}（忽略 ${file.skipped}）`;
      return String(file.count || 0);
    },
    formatSize(size) {
      const bytes = Number(size) || 0;
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    },
    fetchList() {
      const data = {};
      const keyword = (this.keyword || '').trim();
      if (keyword) data.keyword = keyword;
      if (this.status) data.status = this.status;
      this.loading = true;
      this.listError = '';
      this.fetchToken += 1;
      const token = this.fetchToken;
      return this.$services.fileList({
        method: 'get',
        data
      }).then((res) => {
        if (token !== this.fetchToken) return;
        if (!res || res.success === false) {
          this.files = [];
          this.dataDir = '';
          this.listError = (res && res.message) || '查询失败';
          return;
        }
        const payload = res.data || {};
        this.dataDir = payload.dataDir || '';
        this.files = payload.files || [];
        const maxPage = Math.max(1, Math.ceil(this.files.length / this.pageSize) || 1);
        if (this.currentPage > maxPage) this.currentPage = maxPage;
      }).catch((err) => {
        if (token !== this.fetchToken) return;
        this.files = [];
        this.listError = (err && err.message) || '查询失败';
      }).then(() => {
        if (token === this.fetchToken) this.loading = false;
      });
    },
    handleSearch() {
      this.currentPage = 1;
      this.fetchList();
    },
    handleReset() {
      this.keyword = '';
      this.status = '';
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
    openView(row) {
      this.view.visible = true;
      this.view.loading = true;
      this.view.name = row.name;
      this.view.content = '';
      this.view.query = '';
      this.view.findIndex = -1;
      this.view.findTotal = 0;
      this.view.size = row.size || 0;
      this.view.count = row.count || 0;
      this.view.skipped = row.skipped || 0;
      this.view.status = row.status || 'ok';
      this.$services.fileContent({
        method: 'get',
        data: { fileName: row.name }
      }).then((res) => {
        if (!res || res.success === false) {
          this.$message.error((res && res.message) || '读取文件失败');
          return;
        }
        const payload = res.data || {};
        this.view.content = payload.content || '';
        this.view.size = payload.size || this.view.size;
        this.view.count = payload.count || 0;
        this.view.skipped = payload.skipped || 0;
        this.view.status = payload.status || this.view.status;
      }).catch((err) => {
        this.$message.error((err && err.message) || '读取文件失败');
      }).then(() => {
        this.view.loading = false;
      });
    },
    editFromView() {
      const snapshot = {
        creating: false,
        name: this.view.name,
        content: this.view.content,
        query: this.view.query,
        findIndex: this.view.findIndex
      };
      this.view.visible = false;
      this.beginEdit(snapshot);
    },
    openEdit(row) {
      this.clearCheckTimer();
      this.checkToken += 1;
      this.edit.visible = true;
      this.edit.creating = false;
      this.edit.name = row.name;
      this.edit.content = '';
      this.edit.query = '';
      this.edit.findIndex = -1;
      this.edit.findTotal = 0;
      this.edit.loading = true;
      this.check = null;
      this.suspendCheck = true;
      this.$services.fileContent({
        method: 'get',
        data: { fileName: row.name }
      }).then((res) => {
        if (!this.edit.visible) return;
        if (!res || res.success === false) {
          this.$message.error((res && res.message) || '读取文件失败');
          this.edit.visible = false;
          return;
        }
        this.edit.content = (res.data && res.data.content) || '';
        this.$nextTick(() => {
          this.suspendCheck = false;
          this.edit.loading = false;
          this.validateNow(true);
        });
      }).catch((err) => {
        this.$message.error((err && err.message) || '读取文件失败');
        this.edit.visible = false;
        this.edit.loading = false;
        this.suspendCheck = false;
      });
    },
    openCreate() {
      this.create.name = '';
      this.create.template = 'blank';
      this.create.visible = true;
    },
    createAndEdit() {
      const name = (this.create.name || '').trim();
      if (!name) {
        this.$message.warning('文件名不能为空');
        return;
      }
      this.create.visible = false;
      this.beginEdit({
        creating: true,
        name,
        content: this.create.template === 'sample' ? SAMPLE : BLANK
      });
    },
    beginEdit(snapshot) {
      this.clearCheckTimer();
      this.checkToken += 1;
      this.suspendCheck = true;
      this.edit.creating = snapshot.creating;
      this.edit.name = snapshot.name;
      this.edit.content = snapshot.content;
      this.edit.query = snapshot.query || '';
      this.edit.findIndex = snapshot.findIndex == null ? -1 : snapshot.findIndex;
      this.edit.loading = false;
      this.edit.visible = true;
      this.check = null;
      this.$nextTick(() => {
        this.suspendCheck = false;
        this.validateNow(true);
        if (this.edit.findIndex >= 0) this.revealFind('edit');
      });
    },
    onEditChanged() {
      if (!this.edit.visible || this.suspendCheck || this.edit.loading || this.saving) return;
      this.clearCheckTimer();
      this.checking = true;
      this.checkTimer = setTimeout(() => this.validateNow(true), 400);
    },
    clearCheckTimer() {
      if (this.checkTimer) {
        clearTimeout(this.checkTimer);
        this.checkTimer = null;
      }
    },
    validateNow(silent) {
      this.clearCheckTimer();
      this.checkToken += 1;
      const token = this.checkToken;
      this.checking = true;
      return this.$services.fileValidate({
        method: 'post',
        data: {
          fileName: this.edit.name,
          content: this.edit.content,
          creating: this.edit.creating
        }
      }).then((res) => {
        if (token !== this.checkToken) return null;
        if (!res || res.success === false) {
          this.check = null;
          if (!silent) this.$message.error((res && res.message) || '校验失败');
          return null;
        }
        this.check = res.data || null;
        if (!silent) this.$message[this.check && this.check.passed ? 'success' : 'warning'](
          this.check && this.check.passed ? '校验通过' : '校验未通过，不能保存'
        );
        return this.check;
      }).catch((err) => {
        if (token !== this.checkToken) return null;
        this.check = null;
        if (!silent) this.$message.error((err && err.message) || '校验失败');
        return null;
      }).then((result) => {
        if (token === this.checkToken) this.checking = false;
        return result;
      });
    },
    handleSave() {
      if (this.saving || this.edit.loading) return;
      this.saving = true;
      this.validateNow(true).then((check) => {
        if (!check || !check.passed) {
          this.saving = false;
          this.$message.warning('校验未通过，不能保存');
          return;
        }
        const creating = this.edit.creating;
        const request = creating
          ? this.$services.fileCreate({
            method: 'post',
            data: {
              fileName: this.edit.name,
              content: this.edit.content,
              creating: true
            }
          })
          : this.$services.fileUpdate({
            method: 'put',
            data: {
              fileName: this.edit.name,
              content: this.edit.content,
              creating: false
            }
          });
        this.saving = true;
        request.then((res) => {
          if (!res || res.success === false) {
            this.$message.error((res && res.message) || '保存失败');
            return;
          }
          this.$notify({
            title: '成功',
            message: res.message || '已保存并生效',
            type: 'success',
            duration: 3000
          });
          this.edit.visible = false;
          this.fetchList();
        }).catch((err) => {
          this.$message.error((err && err.message) || '保存失败');
        }).then(() => {
          this.saving = false;
        });
      });
    },
    handleDelete(row) {
      const extra = row.status === 'bad'
        ? '该文件当前无法解析，删除后不会再参与加载。'
        : `文件里的 ${row.count || 0} 条功能号会一并移除，并立即从内存缓存卸载。`;
      this.$confirm(
        `确定删除 ${row.name}？${extra}删除后不能恢复。`,
        '删除文件',
        {
          type: 'warning',
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          confirmButtonClass: 'el-button--danger'
        }
      ).then(() => this.$services.fileDelete({
        method: 'delete',
        data: { fileName: row.name }
      })).then((res) => {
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
    editorOf(target) {
      const ref = this.$refs[target === 'view' ? 'viewCm' : 'editCm'];
      return ref && ref.codemirror;
    },
    onEditorOpened(target) {
      const cm = this.editorOf(target);
      if (cm) cm.refresh();
      this.syncEditorSearch(target);
    },
    syncEditorSearch(target, refresh) {
      const cm = this.editorOf(target);
      if (refresh && cm) cm.refresh();
      this.scanMatches(target);
      if (this[target].findIndex >= 0) this.revealFind(target);
      if (target === 'edit') this.markErrorLine();
    },
    clearSearchMarks(target) {
      (this.searchMarks[target] || []).forEach((mark) => mark.clear());
      this.searchMarks[target] = [];
    },
    scanMatches(target) {
      const cm = this.editorOf(target);
      const pane = this[target];
      const query = String(pane.query || '').trim();
      this.clearSearchMarks(target);
      this.searchRanges[target] = [];
      if (!query) {
        pane.findTotal = 0;
        pane.findIndex = -1;
        return;
      }
      if (!cm) return;
      const ranges = [];
      const cursor = cm.getSearchCursor(query, { line: 0, ch: 0 }, true);
      while (cursor.findNext()) {
        ranges.push({ from: { ...cursor.from() }, to: { ...cursor.to() } });
      }
      this.searchRanges[target] = ranges;
      pane.findTotal = ranges.length;
      if (pane.findIndex >= ranges.length) pane.findIndex = -1;
      this.paintMatches(target);
    },
    paintMatches(target) {
      const cm = this.editorOf(target);
      const ranges = this.searchRanges[target] || [];
      const current = this[target].findIndex;
      this.clearSearchMarks(target);
      if (!cm) return;
      cm.operation(() => {
        ranges.forEach((range, index) => {
          const className = index === current ? 'cm-search-current' : 'cm-search-hit';
          this.searchMarks[target].push(cm.markText(range.from, range.to, { className }));
        });
      });
    },
    findLabel(target) {
      const pane = this[target];
      const query = String(pane.query || '').trim();
      if (!query) return '';
      if (!pane.findTotal) return '无匹配';
      if (pane.findIndex < 0) return `共 ${pane.findTotal} 处`;
      return `${pane.findIndex + 1}/${pane.findTotal}`;
    },
    onQueryInput(target) {
      this[target].findIndex = -1;
      this.scanMatches(target);
    },
    markErrorLine() {
      const cm = this.editorOf('edit');
      if (!cm) return;
      if (this.errorLineIndex >= 0) {
        cm.removeLineClass(this.errorLineIndex, 'background', 'cm-error-line');
        cm.removeLineClass(this.errorLineIndex, 'gutter', 'cm-error-gutter');
        this.errorLineIndex = -1;
      }
      const line = (this.formatIssue && this.formatIssue.line) || (this.check && this.check.errorLine);
      if (!line || line < 1 || line > cm.lineCount()) return;
      const index = line - 1;
      cm.addLineClass(index, 'background', 'cm-error-line');
      cm.addLineClass(index, 'gutter', 'cm-error-gutter');
      this.errorLineIndex = index;
    },
    onFindShortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || (event.key !== 'f' && event.key !== 'F')) return;
      if (this.edit.visible) {
        event.preventDefault();
        this.focusFind('editFind');
      } else if (this.view.visible) {
        event.preventDefault();
        this.focusFind('viewFind');
      }
    },
    focusFind(refName) {
      const input = this.$refs[refName];
      if (input && input.focus) input.focus();
    },
    onFindEnter(target, event) {
      this.findStep(target, event && event.shiftKey ? -1 : 1);
    },
    findStep(target, delta) {
      const pane = this[target];
      if (!pane.findTotal) return;
      let index = pane.findIndex;
      if (index < 0 || index >= pane.findTotal) {
        index = delta < 0 ? pane.findTotal - 1 : 0;
      } else {
        index = (index + delta + pane.findTotal) % pane.findTotal;
      }
      pane.findIndex = index;
      this.revealFind(target);
    },
    revealFind(target) {
      const cm = this.editorOf(target);
      const range = (this.searchRanges[target] || [])[this[target].findIndex];
      if (!cm || !range) return;
      this.paintMatches(target);
      cm.setSelection(range.from, range.to);
      cm.scrollIntoView({ from: range.from, to: range.to }, 80);
      this.focusFind(target === 'view' ? 'viewFind' : 'editFind');
    }
  }
};
</script>

<style lang="less" scoped>
.file-page {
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

  .status-select {
    width: 160px;
    flex-shrink: 0;
  }

  .data-dir {
    margin-bottom: 10px;
    color: #909399;
    font-size: 12px;
    line-height: 1.5;
    word-break: break-all;
  }

  .list-error,
  .table-top-button {
    margin-bottom: 10px;
  }

  .table-bottom-page {
    margin-top: 10px;
    text-align: right;
  }

  .delete-button {
    color: #f56c6c;
  }
}

.meta,
.help {
  color: #909399;
  font-size: 12px;
  line-height: 1.5;
}

.help {
  margin: -4px 0 12px 72px;
}

.name-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;

  label {
    width: 72px;
    flex-shrink: 0;
  }

  .el-input {
    flex: 1;
  }
}

.template-label {
  margin-bottom: 0;
}

.templates {
  display: flex;
  gap: 10px;
  margin-left: 72px;
}

.tpl {
  flex: 1;
  text-align: left;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  background: #fff;
  padding: 10px 12px;
  cursor: pointer;
  font-family: inherit;

  b {
    display: block;
    margin-bottom: 4px;
    color: #303133;
    font-weight: 600;
  }

  span {
    color: #909399;
    font-size: 12px;
  }

  &.on {
    border-color: #409eff;
    background: #ecf5ff;
  }
}

.editor-split {
  display: flex;
  gap: 12px;
}

.code-column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.text-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;

  .el-input {
    width: 220px;
  }
}

.find-count {
  min-width: 72px;
  color: #909399;
  font-size: 12px;
  white-space: nowrap;
}

.xml-editor {
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  overflow: hidden;

  :deep(.CodeMirror) {
    height: 420px;
    font-family: Consolas, "Courier New", monospace;
    font-size: 13px;
    line-height: 20px;
  }

  :deep(.cm-search-hit) {
    background: #ffe58f;
  }

  :deep(.cm-search-current) {
    background: #ffc069;
  }

  :deep(.cm-error-line) {
    background: #fde2e2;
  }

  :deep(.cm-error-gutter) {
    background: #fde2e2;
    color: #f56c6c;
  }
}

.result {
  width: 300px;
  flex-shrink: 0;
  max-height: 420px;
  overflow: auto;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  padding: 12px;
  box-sizing: border-box;

  h3 {
    margin: 0 0 8px;
    font-size: 14px;
    font-weight: 600;
  }

  ul {
    margin: 0;
    padding-left: 18px;
  }

  li {
    margin: 6px 0;
    line-height: 1.45;
    font-size: 13px;
  }

  .pass { color: #67c23a; }
  .err { color: #f56c6c; }
  .warn { color: #e6a23c; }
  .pending { color: #909399; }
}

.check-list {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid #ebeef5;

  div {
    font-size: 12px;
    color: #606266;
    line-height: 1.7;
  }
}

.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 6px;
  background: #c0c4cc;

  &.pass { background: #67c23a; }
  &.err { background: #f56c6c; }
}
</style>
