<template>
  <el-dialog
    :title="dialogTitle"
    :visible.sync="dialogVisible"
    width="920px"
    top="5vh"
    append-to-body
    :close-on-click-modal="false"
  >
    <div class="editor-body" v-loading="detailLoading">
      <el-form
        ref="form"
        :model="form"
        :rules="rules"
        label-width="96px"
        @submit.native.prevent
      >
        <div class="section-title">基本信息</div>
        <el-form-item label="目标文件">
          <el-select
            v-model="form.fileName"
            filterable
            allow-create
            default-first-option
            clearable
            :disabled="readonly"
            :placeholder="filePlaceholder"
            style="width: 100%"
          >
            <el-option
              v-for="file in fileOptions"
              :key="file"
              :label="file"
              :value="file"
            />
          </el-select>
          <p class="hint" v-if="mode === 'create'">不填写时写入 custom.xml。新文件名可以带子目录，例如 otc/login.xml。</p>
          <p class="hint" v-else>当前记录位于 {{ originFileName }}，索引 {{ originIndex }}。改到其他文件时，记录会移到目标文件末尾。</p>
        </el-form-item>
        <el-form-item label="功能号" prop="functionId">
          <el-input
            v-model="form.functionId"
            :disabled="readonly"
            maxlength="64"
            clearable
            placeholder="请输入功能号"
          />
        </el-form-item>
        <el-form-item label="说明">
          <el-input
            v-model="form.note"
            :disabled="readonly"
            type="textarea"
            :rows="2"
            placeholder="请输入说明"
          />
        </el-form-item>
        <el-form-item label="延时(毫秒)">
          <el-input-number
            v-model="form.delay"
            :min="0"
            :step="100"
            :precision="0"
            :disabled="readonly"
            controls-position="right"
          />
          <span class="inline-hint">0 表示不延时</span>
        </el-form-item>
        <el-form-item label="返回异常">
          <el-switch v-model="form.hasException" :disabled="readonly" />
        </el-form-item>
        <template v-if="form.hasException">
          <el-form-item label="返回码">
            <el-input
              v-model="form.error.returnCode"
              :disabled="readonly"
              placeholder="整数，可为负数"
            />
          </el-form-item>
          <el-form-item label="错误码">
            <el-input v-model="form.error.errorCode" :disabled="readonly" placeholder="选填" />
          </el-form-item>
          <el-form-item label="错误信息">
            <el-input v-model="form.error.errorInfo" :disabled="readonly" placeholder="选填" />
            <p class="hint">填写了错误码或错误信息时，返回码必填。都不填时，应答为错误码 -101，信息「异常配置为空」。</p>
          </el-form-item>
        </template>

        <div class="section-title">入参匹配</div>
        <div class="section-action" v-if="!readonly">
          <el-button size="mini" type="primary" plain @click="addInput">添加入参</el-button>
        </div>
        <el-table :data="form.inputs" border size="small" empty-text="无入参，该记录作为功能号的默认应答">
          <el-table-column label="参数名" min-width="160">
            <template slot-scope="scope">
              <el-input v-model="scope.row.name" size="mini" :disabled="readonly" placeholder="name" />
            </template>
          </el-table-column>
          <el-table-column label="参数值" min-width="180">
            <template slot-scope="scope">
              <el-input v-model="scope.row.value" size="mini" :disabled="readonly" placeholder="value" />
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="180">
            <template slot-scope="scope">
              <el-input v-model="scope.row.note" size="mini" :disabled="readonly" placeholder="选填" />
            </template>
          </el-table-column>
          <el-table-column v-if="!readonly" label="操作" width="70" align="center">
            <template slot-scope="scope">
              <el-button type="text" size="mini" class="delete-button" @click="removeInput(scope.$index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="section-title">出参字段</div>
        <div class="section-action" v-if="!readonly">
          <el-button size="mini" type="primary" plain @click="addField">添加字段</el-button>
        </div>
        <el-table :data="form.fields" border size="small" empty-text="暂无出参字段">
          <el-table-column label="序号" width="130">
            <template slot-scope="scope">
              <el-input-number
                v-model="scope.row.no"
                :min="0"
                :precision="0"
                :disabled="readonly"
                size="mini"
                controls-position="right"
                style="width: 110px"
              />
            </template>
          </el-table-column>
          <el-table-column label="字段名" min-width="160">
            <template slot-scope="scope">
              <el-input v-model="scope.row.name" size="mini" :disabled="readonly" placeholder="name" />
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="160">
            <template slot-scope="scope">
              <el-input v-model="scope.row.note" size="mini" :disabled="readonly" placeholder="选填" />
            </template>
          </el-table-column>
          <el-table-column label="类型" width="170">
            <template slot-scope="scope">
              <el-select v-model="scope.row.type" size="mini" :disabled="readonly" placeholder="字符串">
                <el-option label="字符串" :value="0" />
                <el-option label="文件路径(Base64)" :value="1" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column v-if="!readonly" label="操作" width="70" align="center">
            <template slot-scope="scope">
              <el-button type="text" size="mini" class="delete-button" @click="removeField(scope.$index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="section-title">出参数据</div>
        <div class="section-action" v-if="!readonly">
          <el-button size="mini" type="primary" plain @click="addRow">添加一行</el-button>
        </div>
        <el-table :data="form.rows" border size="small" empty-text="暂无出参行">
          <el-table-column type="index" label="行" width="50" align="center" />
          <el-table-column
            v-for="field in form.fields"
            :key="field.uid"
            :label="fieldLabel(field)"
            min-width="160"
          >
            <template slot-scope="scope">
              <div v-if="cellOf(scope.row, field.uid)" class="cell-edit">
                <el-input
                  v-model="cellOf(scope.row, field.uid).value"
                  size="mini"
                  :disabled="readonly"
                  placeholder="值"
                />
                <el-popover placement="top" width="240" trigger="click">
                  <el-input
                    v-model="cellOf(scope.row, field.uid).note"
                    type="textarea"
                    :rows="2"
                    :disabled="readonly"
                    placeholder="单元格说明，可空"
                  />
                  <el-button slot="reference" type="text" size="mini">
                    {{ cellOf(scope.row, field.uid).note ? '说明*' : '说明' }}
                  </el-button>
                </el-popover>
              </div>
            </template>
          </el-table-column>
          <el-table-column v-if="!readonly" label="操作" width="70" align="center">
            <template slot-scope="scope">
              <el-button type="text" size="mini" class="delete-button" @click="removeRow(scope.$index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-form>
    </div>
    <span slot="footer">
      <el-button @click="dialogVisible = false">{{ readonly ? '关闭' : '取消' }}</el-button>
      <el-button v-if="!readonly" type="primary" :loading="saving" @click="handleSave">保存</el-button>
    </span>
  </el-dialog>
</template>

<script>
export default {
  name: 'FunctionEditor',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    mode: {
      type: String,
      default: 'create'
    },
    fileName: {
      type: String,
      default: ''
    },
    recordIndex: {
      type: Number,
      default: 0
    },
    files: {
      type: Array,
      default: () => []
    }
  },
  data() {
    const validateFunctionId = (rule, value, callback) => {
      if (!value || !String(value).trim()) {
        callback(new Error('功能号不能为空'));
        return;
      }
      callback();
    };
    return {
      detailLoading: false,
      saving: false,
      uidSeed: 0,
      originFileName: '',
      originIndex: 0,
      form: {
        fileName: '',
        functionId: '',
        note: '',
        hasException: false,
        delay: 0,
        inputs: [],
        fields: [],
        rows: [],
        error: { returnCode: '', errorCode: '', errorInfo: '' }
      },
      rules: {
        functionId: [{ validator: validateFunctionId, trigger: 'blur' }]
      }
    };
  },
  computed: {
    dialogVisible: {
      get() {
        return this.visible;
      },
      set(value) {
        this.$emit('update:visible', value);
      }
    },
    readonly() {
      return this.mode === 'view';
    },
    dialogTitle() {
      if (this.mode === 'create') return '新增功能号';
      if (this.mode === 'view') return '查看功能号';
      return '编辑功能号';
    },
    filePlaceholder() {
      return this.mode === 'create' ? '不填则写入 custom.xml' : '不修改则仍保存在原文件';
    },
    fileOptions() {
      const options = (this.files || []).slice();
      if (this.form.fileName && options.indexOf(this.form.fileName) === -1) {
        options.push(this.form.fileName);
      }
      return options;
    }
  },
  watch: {
    visible(value) {
      if (value) this.handleOpen();
    }
  },
  methods: {
    createEmptyForm(withStarter) {
      const form = {
        fileName: '',
        functionId: '',
        note: '',
        hasException: false,
        delay: 0,
        inputs: [],
        fields: [],
        rows: [],
        error: { returnCode: '', errorCode: '', errorInfo: '' }
      };
      if (withStarter) {
        form.inputs.push({ name: '', value: '', note: '' });
        form.fields.push(this.createField(1));
      }
      return form;
    },
    nextUid() {
      this.uidSeed += 1;
      return `field-${this.uidSeed}`;
    },
    createField(no) {
      return {
        uid: this.nextUid(),
        no,
        name: '',
        note: '',
        type: 0
      };
    },
    handleOpen() {
      this.saving = false;
      this.detailLoading = false;
      this.originFileName = this.fileName;
      this.originIndex = this.recordIndex;
      this.form = this.createEmptyForm(this.mode === 'create');
      if (this.mode === 'create' && this.fileName) {
        this.form.fileName = this.fileName;
      }
      this.$nextTick(() => {
        if (this.$refs.form) this.$refs.form.clearValidate();
      });
      if (this.mode === 'create') return;
      this.loadDetail();
    },
    loadDetail() {
      this.detailLoading = true;
      this.$services.functionDetail({
        method: 'get',
        data: {
          fileName: this.fileName,
          index: this.recordIndex
        }
      }).then((res) => {
        if (!res || res.success === false) {
          this.$message.error((res && res.message) || '查询详情失败');
          this.dialogVisible = false;
          return;
        }
        this.applyDetail(res.data || {});
      }).catch((err) => {
        this.$message.error((err && err.message) || '查询详情失败');
        this.dialogVisible = false;
      }).then(() => {
        this.detailLoading = false;
      });
    },
    applyDetail(data) {
      this.originFileName = data.fileName || this.fileName;
      this.originIndex = data.index === 0 || data.index ? data.index : this.recordIndex;
      const error = data.error || {};
      const fields = (data.fields || []).map((field) => ({
        uid: this.nextUid(),
        no: field.no,
        name: field.name || '',
        note: field.note || '',
        type: Number(field.type) === 1 ? 1 : 0
      }));
      const rows = (data.rows || []).map((row) => {
        const pool = (row.items || []).map((item) => ({
          no: item.no,
          value: item.value || '',
          note: item.note || '',
          used: false
        }));
        const items = fields.map((field) => {
          const found = pool.find((item) => !item.used && Number(item.no) === Number(field.no));
          if (found) found.used = true;
          return {
            uid: field.uid,
            value: found ? found.value : '',
            note: found ? found.note : ''
          };
        });
        return {
          items,
          extra: pool.filter((item) => !item.used).map((item) => ({
            no: item.no,
            value: item.value,
            note: item.note
          }))
        };
      });
      this.form = {
        fileName: data.fileName || '',
        functionId: data.functionId || '',
        note: data.note || '',
        hasException: !!data.hasException,
        delay: data.delay > 0 ? Number(data.delay) : 0,
        inputs: (data.inputs || []).map((item) => ({
          name: item.name || '',
          value: item.value || '',
          note: item.note || ''
        })),
        fields,
        rows,
        error: {
          returnCode: error.returnCode === 0 || error.returnCode ? String(error.returnCode) : '',
          errorCode: error.errorCode || '',
          errorInfo: error.errorInfo || ''
        }
      };
    },
    fieldLabel(field) {
      const name = (field.name || '').trim();
      if (name) return `${field.no}.${name}`;
      return `字段 ${field.no}`;
    },
    cellOf(row, uid) {
      return (row.items || []).find((item) => item.uid === uid) || null;
    },
    addInput() {
      this.form.inputs.push({ name: '', value: '', note: '' });
    },
    removeInput(index) {
      this.form.inputs.splice(index, 1);
    },
    nextFieldNo() {
      const nos = this.form.fields
        .map((field) => Number(field.no))
        .filter((no) => !isNaN(no));
      if (!nos.length) return 1;
      return Math.max.apply(null, nos) + 1;
    },
    addField() {
      const field = this.createField(this.nextFieldNo());
      this.form.fields.push(field);
      this.form.rows.forEach((row) => {
        row.items.push({ uid: field.uid, value: '', note: '' });
      });
    },
    removeField(index) {
      const field = this.form.fields[index];
      this.form.fields.splice(index, 1);
      this.form.rows.forEach((row) => {
        row.items = row.items.filter((item) => item.uid !== field.uid);
      });
    },
    addRow() {
      if (!this.form.fields.length) {
        this.$message.warning('请先添加出参字段');
        return;
      }
      this.form.rows.push({
        items: this.form.fields.map((field) => ({
          uid: field.uid,
          value: '',
          note: ''
        })),
        extra: []
      });
    },
    removeRow(index) {
      this.form.rows.splice(index, 1);
    },
    validateFileName(name) {
      if (!name) return '';
      if (name.indexOf('..') !== -1 || name.indexOf(':') !== -1 || name.indexOf('//') !== -1 || name.indexOf('\\') !== -1) {
        return '文件名不合法';
      }
      const parts = name.split('/');
      for (let i = 0; i < parts.length; i += 1) {
        if (!parts[i]) return '文件名不合法';
      }
      return '';
    },
    collectInputs() {
      const inputs = [];
      for (let i = 0; i < this.form.inputs.length; i += 1) {
        const item = this.form.inputs[i];
        const name = (item.name || '').trim();
        const value = item.value == null ? '' : String(item.value);
        const note = (item.note || '').trim();
        if (!name && !value.trim() && !note) continue;
        if (!name) return { error: `第${i + 1}个入参缺少name` };
        const input = { name, value };
        if (note) input.note = note;
        inputs.push(input);
      }
      return { error: '', inputs };
    },
    fieldHasCellContent(uid) {
      return this.form.rows.some((row) => {
        const cell = (row.items || []).find((item) => item.uid === uid);
        if (!cell) return false;
        return !!((cell.value || '').trim() || (cell.note || '').trim());
      });
    },
    collectFields() {
      const fields = [];
      const nos = [];
      for (let i = 0; i < this.form.fields.length; i += 1) {
        const field = this.form.fields[i];
        const name = (field.name || '').trim();
        const note = (field.note || '').trim();
        const hasContent = !!(name || note || Number(field.type) === 1 || this.fieldHasCellContent(field.uid));
        if (!hasContent) continue;
        if (!name) return { error: `第${i + 1}个出参字段缺少name` };
        if (field.no === '' || field.no === null || field.no === undefined || isNaN(Number(field.no))) {
          return { error: `第${i + 1}个出参字段缺少no` };
        }
        const no = Number(field.no);
        if (nos.indexOf(no) !== -1) return { error: `出参字段序号 ${no} 重复` };
        nos.push(no);
        fields.push(field);
      }
      return { error: '', fields };
    },
    collectError() {
      if (!this.form.hasException) return { error: '', errorItem: null };
      const returnCodeText = this.form.error.returnCode == null ? '' : String(this.form.error.returnCode).trim();
      const errorCode = (this.form.error.errorCode || '').trim();
      const errorInfo = (this.form.error.errorInfo || '').trim();
      if (!returnCodeText && !errorCode && !errorInfo) return { error: '', errorItem: null };
      if ((errorCode || errorInfo) && !returnCodeText) {
        return { error: '异常返回码 returnCode 不能为空' };
      }
      if (returnCodeText && !/^-?\d+$/.test(returnCodeText)) {
        return { error: '异常返回码 returnCode 必须是整数' };
      }
      const errorItem = {};
      if (returnCodeText) errorItem.returnCode = Number(returnCodeText);
      if (errorCode) errorItem.errorCode = errorCode;
      if (errorInfo) errorItem.errorInfo = errorInfo;
      return { error: '', errorItem };
    },
    buildRows(fields) {
      const uidToNo = {};
      fields.forEach((field) => {
        uidToNo[field.uid] = Number(field.no);
      });
      return this.form.rows.map((row) => {
        const items = [];
        (row.items || []).forEach((cell) => {
          if (!Object.prototype.hasOwnProperty.call(uidToNo, cell.uid)) return;
          const item = {
            no: uidToNo[cell.uid],
            value: cell.value == null ? '' : String(cell.value)
          };
          if ((cell.note || '').trim()) item.note = cell.note.trim();
          items.push(item);
        });
        (row.extra || []).forEach((cell) => {
          if (cell.no === '' || cell.no === null || cell.no === undefined || isNaN(Number(cell.no))) return;
          const item = {
            no: Number(cell.no),
            value: cell.value == null ? '' : String(cell.value)
          };
          if ((cell.note || '').trim()) item.note = cell.note.trim();
          items.push(item);
        });
        return { items };
      });
    },
    buildPayload() {
      const fileName = (this.form.fileName || '').trim();
      const fileError = this.validateFileName(fileName);
      if (fileError) return { error: fileError };
      if (this.form.delay < 0) return { error: '延时不能为负数' };
      const inputsResult = this.collectInputs();
      if (inputsResult.error) return { error: inputsResult.error };
      const fieldsResult = this.collectFields();
      if (fieldsResult.error) return { error: fieldsResult.error };
      const errorResult = this.collectError();
      if (errorResult.error) return { error: errorResult.error };
      const payload = {
        functionId: String(this.form.functionId || '').trim(),
        note: (this.form.note || '').trim(),
        hasException: !!this.form.hasException,
        delay: this.form.delay > 0 ? Number(this.form.delay) : 0,
        inputs: inputsResult.inputs,
        fields: fieldsResult.fields.map((field) => {
          const item = {
            no: Number(field.no),
            name: field.name.trim()
          };
          if ((field.note || '').trim()) item.note = field.note.trim();
          if (Number(field.type) === 1) item.type = 1;
          return item;
        }),
        rows: this.buildRows(fieldsResult.fields)
      };
      if (fileName) payload.fileName = fileName;
      if (errorResult.errorItem) payload.error = errorResult.errorItem;
      return { error: '', payload };
    },
    handleSave() {
      this.$refs.form.validate((valid) => {
        if (!valid) return;
        const built = this.buildPayload();
        if (built.error) {
          this.$message.warning(built.error);
          return;
        }
        const request = this.mode === 'create'
          ? this.$services.functionCreate({ method: 'post', data: built.payload })
          : this.$services.functionUpdate({
            method: 'put',
            params: {
              fileName: this.originFileName,
              index: this.originIndex
            },
            data: built.payload
          });
        this.saving = true;
        request.then((res) => {
          if (!res || res.success === false) {
            this.$message.error((res && res.message) || '保存失败');
            return;
          }
          const saved = res.data || {};
          const location = saved.fileName ? `（${saved.fileName} 索引 ${saved.index}）` : '';
          this.$notify({
            title: '成功',
            message: `${res.message || '已保存并生效'}${location}`,
            type: 'success',
            duration: 3000
          });
          this.dialogVisible = false;
          this.$emit('saved', saved);
        }).catch((err) => {
          this.$message.error((err && err.message) || '保存失败');
        }).then(() => {
          this.saving = false;
        });
      });
    }
  }
};
</script>

<style lang="less" scoped>
.editor-body {
  max-height: calc(100vh - 240px);
  overflow: auto;
  padding-right: 4px;
}

.section-title {
  margin: 16px 0 12px;
  padding-left: 8px;
  border-left: 3px solid #409eff;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
}

.section-action {
  margin-bottom: 8px;
}

.hint {
  margin: 6px 0 0;
  color: #909399;
  font-size: 12px;
  line-height: 1.6;
}

.inline-hint {
  margin-left: 8px;
  color: #909399;
  font-size: 12px;
}

.cell-edit {
  display: flex;
  align-items: center;

  .el-input {
    flex: 1;
  }
}

.delete-button {
  color: #f56c6c;
}
</style>
