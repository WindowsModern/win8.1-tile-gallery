// 参考链接：
// https://learn.microsoft.com/zh-cn/previous-versions/windows/apps/hh761491(v=win.10)?redirectedfrom=MSDN
// https://learn.microsoft.com/zh-cn/uwp/schemas/tiles/tilesschema/element-binding?utm_source=chatgpt.com
(function(global) {
    "use strict";
    /// <var name="nsxml" type="Windows.Data.Xml" />
    var nsxml = Windows.Data.Xml;
    /// <var name="nsxmldom" type="Windows.Data.Xml.Dom" />
    var nsxmldom = nsxml.Dom;
    /**
     * @enum {string}
     * @readonly
     * @description 磁贴品牌显示形式
     */
    const tileBranding = {
        /** @type {string} 无品牌显示 */
        none: "none",
        /** @type {string} 仅显示品牌名称 */
        name: "name",
        /** @type {string} 显示品牌名称和徽标 */
        logo: "logo",
        /** @type {string} 显示品牌名称和徽标 */
        /*nameAndLogo: "nameAndLogo"*/
    };
    /**
     * 磁贴 XML 文档元素可选属性
     * @interface
     * @property {string|undefined} fallback - 只读，回滚模板名称。可选，若使用默认值，则设置为 void 0。
     * @property {string|undefined} lang - 指定语言，如 "en-US"。可选，若使用默认值，则设置为 void 0。
     * @property {string|undefined} baseUri - 图片基准 URI。可选，若使用默认值，则设置为 void 0。
     * @property {"none"|"logo"|"name"|undefined} branding - 品牌显示形式。可选，若使用默认值，则设置为 void 0。
     * @property {boolean|undefined} addImageQuery - 是否允许追加图片查询参数。可选，若使用默认值，则设置为 void 0。
     * @property {string|undefined} contentId - 唯一内容标识。可选，若使用默认值，则设置为 void 0。
     */
    function ISharedTileElementProperties() {
        var branding = void 0;
        var lang = void 0;
        var baseUri = void 0;
        var addImageQuery = void 0;
        var contentId = void 0;
        /** 
         * 磁贴应该用来显示应用品牌的形式。
         * @type {"none"|"logo"|"name"|undefined}
         */
        Object.defineProperty(this, "branding", {
            get: function() { return branding; },
            set: function(eBranding) {
                var value = (eBranding || "").trim();
                switch (value) {
                    case tileBranding.none:
                    case tileBranding.name:
                    case tileBranding.logo:
                        branding = value;
                        return;
                }
                if (value.length == 0) branding = void 0;
                else throw "Invalid tile branding value.";
            },
            enumerable: true
        });
        /**
         * XML 有效负载的目标区域设置，指定为 BCP-47 语言标记 ，例如“en-US”或“fr-FR”。 此处指定的区域设置将替代 视觉对象中的区域设置，但可以由 文本中的区域设置替代。 如果此值为文字字符串，则此属性默认为用户的用户界面语言。 如果此值为字符串参考，则此属性默认为解析字符串时由 Windows 运行时选择的区域设置。 如果未指定此值，请参阅备注。
         *  @type {string|undefined} 
         */
        Object.defineProperty(this, "lang", {
            get: function() { return lang; },
            set: function(szLocaleName) { lang = (szLocaleName || "").trim(); },
            enumerable: true
        });
        /**
         * 与图像源属性中的相对 URI 组合的默认基 URI。
         *  @type {string|undefined} 
         */
        Object.defineProperty(this, "baseUri", {
            get: function() { return baseUri; },
            set: function(szBaseUri) { baseUri = (szBaseUri || "").trim(); },
            enumerable: true
        });
        /**
         *  设置为 true 以允许 Windows 将查询字符串追加到磁贴通知中提供的图像 URI。 如果你的服务器托管图像并且可以处理查询字符串，则可通过基于查询字符串搜索图像变量，或通过忽略查询字符串并且不带查询字符串按指定方式返回图像，来使用此特性。 此查询字符串指定比例、对比度设置和语言;例如，值为
         * “www.website.com/images/hello.png”
         * 包含在通知中变为
         * “www.website.com/images/hello.png?ms-scale=100&ms-contrast=standard&ms-lang=en-us”
         * @type {boolean|undefined}
         */
        Object.defineProperty(this, "addImageQuery", {
            get: function() { return addImageQuery; },
            set: function(bEnable) {
                if (bEnable == true || bEnable == false) addImageQuery = bEnable;
                else if (typeof bEnable === "undefined" || bEnable == null) addImageQuery = void 0;
                else if (typeof bEnable === "number") addImageQuery = (bEnable != 0);
                else throw "Invalid add image query value";
            },
            enumerable: true
        });
        /** 
         * 设置为唯一标识通知内容的发件人定义的字符串。 这可以防止在大型磁贴模板显示最后三个宽磁贴通知的情况下重复。
         * @type {string|undefined} 
         */
        Object.defineProperty(this, "contentId", {
            get: function() { return contentId; },
            set: function(szContentId) { contentId = szContentId; },
            enumerable: true
        });
    }
    /**
     * 磁贴模板基类
     * @constructor
     * @implements ISharedTileElementProperties
     * @param {string} templateName - 模板名称
     * @param {number} [ver=1] - 模板版本，默认为1。只支持值 1, 2, 3。
     * @param {string} [fallback] - 回滚模板名称
     * @property {number} version - 只读，模板版本
     * @property {string} template - 只读，模板名称
     * @property {string|undefined} fallback - 只读，回滚模板名称。可选，若使用默认值，则设置为 void 0。
     * @property {string|undefined} lang - 指定语言，如 "en-US"。可选，若使用默认值，则设置为 void 0。
     * @property {string|undefined} baseUri - 图片基准 URI。可选，若使用默认值，则设置为 void 0。
     * @property {"none"|"logo"|"name"|undefined} branding - 品牌显示形式。可选，若使用默认值，则设置为 void 0。
     * @property {boolean|undefined} addImageQuery - 是否允许追加图片查询参数。可选，若使用默认值，则设置为 void 0。
     * @property {string|undefined} contentId - 唯一内容标识。可选，若使用默认值，则设置为 void 0。
     */
    function TileTemplate(templateName, ver, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="ver" type="[number]" />
        /// <param name="fallback" type="[string]" />
        ISharedTileElementProperties.call(this);
        var version = ver || 1;
        var tname = templateName;
        var fb = fallback;
        /**
         * 模板版本
         * @readonly
         * @type {number}
         */
        Object.defineProperty(this, "version", {
            get: function() { return version; },
            enumerable: true
        });
        /**
         * 模板名称
         * @readonly
         * @type {string}
         */
        Object.defineProperty(this, "template", {
            get: function() { return tname; },
            enumerable: true
        });
        /**
         * 回退模板名称
         * @readonly
         * @type {string|undefined}
         */
        Object.defineProperty(this, "fallback", {
            get: function() { return fb; },
            enumerable: true
        });
        /**
         * 获取 Tile Binding 节点（XmlElement）
         *
         * @function
         * @memberof TileTemplate
         * @returns {Windows.Data.Xml.Dom.XmlElement}
         *
         * @description
         * 根据模板内容（images / texts）生成一个 <binding> 节点，
         * 可直接加入 Tile XML 的 <visual> 节点中。
         *
         * 注意：返回的节点属于新创建的 XmlDocument，需要在同一 document 下使用。
         */
        this.getBinding = function() {
            /// <returns type="Windows.Data.Xml.Dom.XmlElement" />
        };
    }
    /**
     * 磁贴 XML 构建接口
     * @interface
     * @property {function} getXml - 获取 XML 对象的方法
     * @property {function} getXmlString - 获取 XML 字符串的方法
     */
    function ITileXmlBuild() {
        /**
         * 获取 Windows.Data.Xml.Dom.XmlDocument 对象
         * @function
         * @returns {Windows.Data.Xml.Dom.XmlDocument}
         */
        this.getXml = function() {
            /// <returns type="Windows.Data.Xml.Dom.XmlDocument" />
        };
        /**
         * 获取 XML 字符串
         * @function
         * @returns {string}
         */
        this.getXmlString = function() {
            /// <returns type="string" />
        };
    }
    /**
     * 图像磁贴部件接口
     * @interface
     * @param {number} len - 图像数组长度
     * @property {Array<string>} images - 图像数据数组（为符合磁贴规范的 URL）
     * @property {Array<string>} alts - 替代文本数组
     * @property {Array<boolean|undefined>} addImagesQuery - 是否允许追加图片查询参数数组，作用于单独的图片节点。可选。如果使用默认值，请设置 void 0。
     */
    function IImageTilePart(len) {
        /// <param name="len" type="number" />
        var imgs = new Array(len);
        var alts = new Array(len);
        var aiq = new Array(len);
        /**
         * 图像 URL 数组
         * 每个元素对应模板中的一个 <image> 节点，按序
         *
         * @type {Array<string>}
         */
        Object.defineProperty(this, "images", {
            get: function() { return imgs; },
            enumerable: true
        });
        /**
         * 图像替代文本数组
         * 对应 <image alt="...">
         *
         * @type {Array<string>}
         */
        Object.defineProperty(this, "alts", {
            get: function() { return alts; },
            enumerable: true
        });
        /**
         * 	设置为 true 以允许 Windows 将查询字符串追加到磁贴通知中提供的图像 URI。 如果你的服务器托管图像并且可以处理查询字符串，则可通过基于查询字符串搜索图像变量，或通过忽略查询字符串并且不带查询字符串按指定方式返回图像，来使用此特性。 此查询字符串指定比例、对比度设置和语言;例如，值为
         * 	“www.website.com/images/hello.png”
         * 	包含在通知中变为
         * 	“www.website.com/images/hello.png?ms-scale=100&ms-contrast=standard&ms-lang=en-us”
         *  对应 <image [addImageQuery="true|false"]>。可选
         *
         * @type {Array<boolean>}
         */
        Object.defineProperty(this, "addImagesQuery", {
            get: function() { return aiq; },
            enumerable: true
        });
    }
    /**
     * 文本磁贴部件接口
     * @interface
     * @param {number} len - 文本数组长度
     * @property {Array<string>} texts - 文本数据数组
     * @property {Array<string|undefined>} langs - 对应的区域名称数组，如“en-US”。可选。如果使用默认值，请设置 void 0。
     */
    function ITextTilePart(len) {
        /// <param name="len" type="number" />
        var txts = new Array(len);
        var langs = new Array(len);
        /**
         * 文本数组
         * 每个元素对应模板中的一个 <text> 节点，按序
         *
         * @type {Array<string>}
         */
        Object.defineProperty(this, "texts", {
            get: function() { return txts; },
            enumerable: true
        });
        /**
         * 对应的区域名称，如“en-US”
         * 每个元素对应模板中的一个 <text [lang="..."]> 节点，按序。可选
         *
         * @type {Array<string>}
         */
        Object.defineProperty(this, "langs", {
            get: function() { return langs; },
            enumerable: true
        });
    }
    /**
     * 图像磁贴模板类
     *
     * 仅包含图像节点的磁贴模板
     *
     * @constructor
     * @extends TileTemplate
     * @implements IImageTilePart
     *
     * @param {string} templateName - 模板名称
     * @param {number} [ver=1] - 模板版本
     * @param {number} len - 图像数量
     * @param {string} [fallback] - 回退模板
     *
     * @property {Array<string>} images - 图像 URL 数组
     * @property {Array<string>} alts - 图像替代文本数组
     */
    function ImageTileTemplate(templateName, ver, len, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="ver" type="[number]" />
        /// <param name="len" type="number" />
        /// <param name="fallback" type="[string]" />
        TileTemplate.call(this, templateName, ver, fallback);
        IImageTilePart.call(this, len);
        this.getBinding = function() {
            /// <returns type="nsxmldom.XmlElement" />
            /** @type {nsxmldom.XmlDocument} */
            var xmlDoc = new nsxmldom.XmlDocument();
            /** @type {nsxmldom.XmlElement} */
            var bindingNode = xmlDoc.createElement("binding");
            bindingNode.setAttribute("template", this.template);
            if ((this.fallback || "").trim().length > 0) bindingNode.setAttribute("fallback", this.fallback.trim());
            if ((this.lang || "").trim().length > 0) bindingNode.setAttribute("lang", this.lang.trim());
            if ((this.baseUri || "").trim().length > 0) bindingNode.setAttribute("baseUri", this.baseUri.trim());
            if ((this.branding || "").trim().length > 0) bindingNode.setAttribute("branding", this.branding.trim());
            if (typeof this.addImageQuery !== "undefined" && typeof this.addImageQuery === "boolean") bindingNode.setAttribute("addImageQuery", this.addImageQuery);
            if ((this.contentId || "").trim().length > 0) bindingNode.setAttribute("contentId", this.contentId.trim());
            if (this.images) {
                this.images.forEach(function(src, i) {
                    if (!src) return;
                    /** @type {nsxmldom.XmlElement} */
                    var imgNode = xmlDoc.createElement("image");
                    imgNode.setAttribute("id", (i + 1).toString());
                    imgNode.setAttribute("src", src);
                    try {
                        if (this.alts && this.alts[i]) {
                            imgNode.setAttribute("alt", this.alts[i]);
                        }
                    } catch (e) {}
                    try {
                        if (this.addImagesQuery && typeof this.addImagesQuery[i] == "boolean") {
                            imgNode.setAttribute("addImageQuery", this.addImagesQuery[i]);
                        }
                    } catch (e) {}
                    bindingNode.appendChild(imgNode);
                }, this);
            }
            return bindingNode;
        };
    }
    /**
     * 文本磁贴模板类
     *
     * 仅包含文本节点的磁贴模板
     *
     * @constructor
     * @extends TileTemplate
     * @implements ITextTilePart
     *
     * @param {string} templateName - 模板名称
     * @param {number} [ver=1] - 模板版本
     * @param {number} len - 文本数量
     * @param {string} [fallback] - 回退模板
     *
     * @property {Array<string>} texts - 文本数组
     */
    function TextTileTemplate(templateName, ver, len, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="ver" type="[number]" />
        /// <param name="len" type="number" />
        /// <param name="fallback" type="[string]" />
        TileTemplate.call(this, templateName, ver, fallback)
        ITextTilePart.call(this, len);
        this.getBinding = function() {
            /// <returns type="nsxmldom.XmlElement" />
            /** @type {nsxmldom.XmlDocument} */
            var xmlDoc = new nsxmldom.XmlDocument();
            /** @type {nsxmldom.XmlElement} */
            var bindingNode = xmlDoc.createElement("binding");
            bindingNode.setAttribute("template", this.template);
            if ((this.fallback || "").trim().length > 0) bindingNode.setAttribute("fallback", this.fallback.trim());
            if ((this.lang || "").trim().length > 0) bindingNode.setAttribute("lang", this.lang.trim());
            if ((this.baseUri || "").trim().length > 0) bindingNode.setAttribute("baseUri", this.baseUri.trim());
            if ((this.branding || "").trim().length > 0) bindingNode.setAttribute("branding", this.branding.trim());
            if (typeof this.addImageQuery !== "undefined" && typeof this.addImageQuery === "boolean") bindingNode.setAttribute("addImageQuery", this.addImageQuery);
            if ((this.contentId || "").trim().length > 0) bindingNode.setAttribute("contentId", this.contentId.trim());
            if (this.texts) {
                var self = this;
                this.texts.forEach(function(txt, i) {
                    if (!txt) return;
                    /** @type {nsxmldom.XmlElement} */
                    var textNode = xmlDoc.createElement("text");
                    textNode.setAttribute("id", (i + 1).toString());
                    textNode.innerText = txt;
                    try {
                        if (self.langs && (self.langs[i] || "").trim().length > 0) {
                            textNode.setAttribute("lang", self.langs[i].trim());
                        }
                    } catch (e) {}
                    bindingNode.appendChild(textNode);
                });
            }
            return bindingNode;
        };
    }
    /**
     * 图文混合磁贴模板类
     *
     * 同时包含图像节点与文本节点
     *
     * @constructor
     * @extends TileTemplate
     * @implements IImageTilePart
     * @implements ITextTilePart
     *
     * @param {string} templateName - 模板名称
     * @param {number} [ver=1] - 模板版本
     * @param {number} imgLen - 图像数量
     * @param {number} textLen - 文本数量
     * @param {string} [fallback] - 回退模板
     *
     * @property {Array<string>} images - 图像 URL 数组
     * @property {Array<string>} alts - 图像替代文本数组
     * @property {Array<string>} texts - 文本数组
     */
    function ImageAndTextTileTemplate(templateName, ver, imgLen, textLen, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="ver" type="[number]" />
        /// <param name="imgLen" type="number" />
        /// <param name="textLen" type="number" />
        /// <param name="fallback" type="[string]" />
        TileTemplate.call(this, templateName, ver, fallback);
        IImageTilePart.call(this, imgLen);
        ITextTilePart.call(this, textLen);
        this.getBinding = function() {
            /// <returns type="nsxmldom.XmlElement" />
            /** @type {nsxmldom.XmlDocument} */
            var xmlDoc = new nsxmldom.XmlDocument();
            /** @type {nsxmldom.XmlElement} */
            var bindingNode = xmlDoc.createElement("binding");
            bindingNode.setAttribute("template", this.template);
            if ((this.fallback || "").trim().length > 0) bindingNode.setAttribute("fallback", this.fallback.trim());
            if ((this.lang || "").trim().length > 0) bindingNode.setAttribute("lang", this.lang.trim());
            if ((this.baseUri || "").trim().length > 0) bindingNode.setAttribute("baseUri", this.baseUri.trim());
            if ((this.branding || "").trim().length > 0) bindingNode.setAttribute("branding", this.branding.trim());
            if (typeof this.addImageQuery !== "undefined" && typeof this.addImageQuery === "boolean") bindingNode.setAttribute("addImageQuery", this.addImageQuery);
            if ((this.contentId || "").trim().length > 0) bindingNode.setAttribute("contentId", this.contentId.trim());
            if (this.images) {
                this.images.forEach(function(src, i) {
                    if (!src) return;
                    /** @type {nsxmldom.XmlElement} */
                    var imgNode = xmlDoc.createElement("image");
                    imgNode.setAttribute("id", (i + 1).toString());
                    imgNode.setAttribute("src", src);
                    try { if (this.alts && this.alts[i]) imgNode.setAttribute("alt", this.alts[i]); } catch (e) {}
                    try {
                        if (this.addImagesQuery && typeof this.addImagesQuery[i] == "boolean") {
                            imgNode.setAttribute("addImageQuery", this.addImagesQuery[i]);
                        }
                    } catch (e) {}
                    bindingNode.appendChild(imgNode);
                }, this);
            }
            if (this.texts) {
                var self = this;
                this.texts.forEach(function(txt, i) {
                    if (!txt) return;
                    /** @type {nsxmldom.XmlElement} */
                    var textNode = xmlDoc.createElement("text");
                    textNode.setAttribute("id", (i + 1).toString());
                    textNode.innerText = txt;
                    try {
                        if (self.langs && (self.langs[i] || "").trim().length > 0) {
                            textNode.setAttribute("lang", self.langs[i].trim());
                        }
                    } catch (e) {}
                    bindingNode.appendChild(textNode);
                });
            }
            return bindingNode;
        };
    }
    /**
     * 继承辅助函数：创建一个继承自基类的子类，并固定部分构造函数参数
     * 
     * 该函数接受一个基类以及任意数量的固定参数。这些固定参数将被前置到
     * 子类构造函数的参数列表前。当子类被实例化时，固定参数与实例化时传入
     * 的参数合并后传递给基类构造函数。
     * 
     * @param {Function} baseClass - 要继承的基类构造函数
     * @param {string} templateName - 模板名称（固定参数示例）
     * @param {number} version - 模板版本（固定参数示例，可选）
     * @param {number|number} imgLen|len - 对于图像或文本模板，则使用这个参数表示图像或文本数组长度。对于使用图文模板，该参数则是表示图像数组长度
     * @param {number|string} [textLen|fallback] - 对于图像或文本模板，则使用这个参数表示回滚模板名称。对于使用图文模板，该参数则是表示文本数组长度
     * @param {string|undefined} [fallback|] - 对于图文模板，则使用这个参数表示回滚模板名称
     * @returns {Function} 新的子类构造函数
     */
    function inheritTemplate(baseClass, templateName, version, imgLen, textLen, fallback) {
        var constructorArgs = Array.prototype.slice.call(arguments, 1);
        var childClass = function() {
            var args = constructorArgs.concat(
                Array.prototype.slice.call(arguments)
            );
            baseClass.apply(this, args);
        };
        try { childClass.name = templateName; } catch (e) {}
        childClass.prototype = Object.create(baseClass.prototype);
        childClass.prototype.constructor = childClass;
        return childClass;
    }
    /**
     * 继承图像磁贴模板的辅助函数
     * 创建一个继承自 ImageTileTemplate 的子类，并固定部分构造函数参数。
     * 
     * @param {string} templateName - 模板名称
     * @param {number} [version] - 模板版本，可选，默认为1
     * @param {number} len - 图像数组长度（必需参数）
     * @param {string} [fallback] - 回滚模板名称
     * @returns {Function} 新的子类构造函数
     * 
     * @example
     * var MyImageTile = inheritImageTileTemplate('MyImage', 2, 5, null);
     * var instance = new MyImageTile(); // 实际调用 ImageTileTemplate('MyImage', 2, 5, null)
     */
    function inheritImageTileTemplate(templateName, version, len, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="version" type="[number]" />
        /// <param name="len" type="number" />
        /// <param name="fallback" type="[string]" />
        // 调用通用 inheritTemplate，固定基类为 ImageTileTemplate，并将传入的参数作为固定参数传递
        return inheritTemplate(ImageTileTemplate, templateName, version, len, fallback);
    }
    /**
     * 继承文本磁贴模板的辅助函数
     * 创建一个继承自 TextTileTemplate 的子类，并固定部分构造函数参数。
     * 
     * @param {string} templateName - 模板名称
     * @param {number} [version] - 模板版本，可选，默认为1
     * @param {number} len - 文本数组长度（必需参数）
     * @param {string} [fallback] - 回滚模板名称
     * @returns {Function} 新的子类构造函数
     * 
     * @example
     * var MyTextTile = inheritTextTileTemplate('MyText', 1, 3, 'default');
     * var instance = new MyTextTile(); // 实际调用 TextTileTemplate('MyText', 1, 3, 'default')
     */
    function inheritTextTileTemplate(templateName, version, len, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="version" type="[number]" />
        /// <param name="len" type="number" />
        /// <param name="fallback" type="[string]" />
        return inheritTemplate(TextTileTemplate, templateName, version, len, fallback);
    }
    /**
     * 继承图文混合磁贴模板的辅助函数
     * 创建一个继承自 ImageAndTextTileTemplate 的子类，并固定部分构造函数参数。
     * 
     * @param {string} templateName - 模板名称
     * @param {number} [version] - 模板版本，可选，默认为1
     * @param {number} imgLen - 图像数组长度（必需参数）
     * @param {number} textLen - 文本数组长度（必需参数）
     * @param {string} [fallback] - 回滚模板名称
     * @returns {Function} 新的子类构造函数
     * 
     * @example
     * var MyComposite = inheritImageAndTextTileTemplate('MyComposite', 2, 4, 3, null);
     * var instance = new MyComposite(); // 实际调用 ImageAndTextTileTemplate('MyComposite', 2, 4, 3, null)
     */
    function inheritImageAndTextTileTemplate(templateName, version, imgLen, textLen, fallback) {
        /// <param name="templateName" type="string" />
        /// <param name="version" type="[number]" />
        /// <param name="imgLen" type="number" />
        /// <param name="textLen" type="number" />
        /// <param name="fallback" type="[string]" />
        return inheritTemplate(ImageAndTextTileTemplate, templateName, version, imgLen, textLen, fallback);
    }
    TileTemplate.Templates = {
        TileSquareBlock: inheritTextTileTemplate("TileSquareBlock", 1, 2),
        TileSquare150x150Block: inheritTextTileTemplate("TileSquare150x150Block", 2, 2, "TileSquareBlock"),
        TileSquareText01: inheritTextTileTemplate("TileSquareText01", 1, 4),
        TileSquare150x150Text01: inheritTextTileTemplate("TileSquare150x150Text01", 2, 4, "TileSquareText01"),
        TileSquareText02: inheritTextTileTemplate("TileSquareText02", 1, 2),
        TileSquare150x150Text02: inheritTextTileTemplate("TileSquare150x150Text02", 2, 2, "TileSquareText02"),
        TileSquareText03: inheritTextTileTemplate("TileSquareText03", 1, 4),
        TileSquare150x150Text03: inheritTextTileTemplate("TileSquare150x150Text03", 2, 4, "TileSquareText03"),
        TileSquareText04: inheritTextTileTemplate("TileSquareText04", 1, 1),
        TileSquare150x150Text04: inheritTextTileTemplate("TileSquare150x150Text04", 2, 1, "TileSquareText04"),
        TileSquareImage: inheritImageTileTemplate("TileSquareImage", 1, 1),
        TileSquare150x150Image: inheritImageTileTemplate("TileSquare150x150Image", 2, 1, "TileSquareImage"),
        TileSquarePeekImageAndText01: inheritImageAndTextTileTemplate("TileSquarePeekImageAndText01", 1, 1, 4),
        TileSquare150x150PeekImageAndText01: inheritImageAndTextTileTemplate("TileSquare150x150PeekImageAndText01", 2, 1, 4, "TileSquarePeekImageAndText01"),
        TileSquarePeekImageAndText02: inheritImageAndTextTileTemplate("TileSquarePeekImageAndText02", 1, 1, 2),
        TileSquare150x150PeekImageAndText02: inheritImageTileTemplate("TileSquare150x150PeekImageAndText02", 1, 1, "TileSquarePeekImageAndText02"),
        TileSquarePeekImageAndText03: inheritImageAndTextTileTemplate("TileSquarePeekImageAndText03", 1, 1, 4),
        TileSquare150x150PeekImageAndText03: inheritImageAndTextTileTemplate("TileSquare150x150PeekImageAndText03", 2, 1, 4, "TileSquarePeekImageAndText03"),
        TileSquarePeekImageAndText04: inheritImageAndTextTileTemplate("TileSquarePeekImageAndText04", 1, 1, 1),
        TileSquare150x150PeekImageAndText04: inheritImageAndTextTileTemplate("TileSquare150x150PeekImageAndText04", 2, 1, 1, "TileSquarePeekImageAndText04"),
        TileWideText01: inheritTextTileTemplate("TileWideText01", 1, 5),
        TileWide310x150Text01: inheritTextTileTemplate("TileWide310x150Text01", 2, 5, "TileWideText01"),
        TileWideText02: inheritTextTileTemplate("TileWideText02", 1, 10),
        TileWide310x150Text02: inheritTextTileTemplate("TileWide310x150Text02", 2, 10, "TileWideText02"),
        TileWideText03: inheritTextTileTemplate("TileWideText03", 1, 1),
        TileWide310x150Text03: inheritTextTileTemplate("TileWide310x150Text03", 2, 1, "TileWideText03"),
        TileWideText04: inheritTextTileTemplate("TileWideText04", 1, 1),
        TileWide310x150Text04: inheritTextTileTemplate("TileWide310x150Text04", 2, 1, "TileWideText04"),
        TileWideText05: inheritTextTileTemplate("TileWideText05", 1, 5),
        TileWide310x150Text05: inheritTextTileTemplate("TileWide310x150Text05", 2, 5, "TileWideText05"),
        TileWideText06: inheritTextTileTemplate("TileWideText06", 1, 10),
        TileWide310x150Text06: inheritTextTileTemplate("TileWide310x150Text06", 2, 10, "TileWideText06"),
        TileWideText07: inheritTextTileTemplate("TileWideText07", 1, 9),
        TileWide310x150Text07: inheritTextTileTemplate("TileWide310x150Text07", 2, 9, "TileWideText07"),
        TileWideText08: inheritTextTileTemplate("TileWideText08", 1, 10),
        TileWide310x150Text08: inheritTextTileTemplate("TileWide310x150Text08", 2, 10, "TileWideText08"),
        TileWideText09: inheritTextTileTemplate("TileWideText09", 1, 2),
        TileWide310x150Text09: inheritTextTileTemplate("TileWide310x150Text09", 2, 2, "TileWideText09"),
        TileWideText10: inheritTextTileTemplate("TileWideText10", 1, 9),
        TileWide310x150Text10: inheritTextTileTemplate("TileWide310x150Text10", 2, 9, "TileWideText10"),
        TileWideBlockAndText01: inheritTextTileTemplate("TileWideBlockAndText01", 1, 6),
        TileWide310x150BlockAndText01: inheritTextTileTemplate("TileWide310x150BlockAndText01", 2, 6, "TileWideBlockAndText01"),
        TileWideBlockAndText02: inheritTextTileTemplate("TileWideBlockAndText02", 1, 3),
        TileWide310x150BlockAndText02: inheritTextTileTemplate("TileWide310x150BlockAndText02", 2, 3, "TileWideBlockAndText02"),
        TileWideImage: inheritImageTileTemplate("TileWideImage", 1, 1),
        TileWide310x150Image: inheritImageTileTemplate("TileWide310x150Image", 2, 1, "TileWideImage"),
        TileWideImageCollection: inheritImageTileTemplate("TileWideImageCollection", 1, 5),
        TileWide310x150ImageCollection: inheritImageTileTemplate("TileWide310x150ImageCollection", 2, 5, "TileWideImageCollection"),
        TileWideImageAndText01: inheritImageAndTextTileTemplate("TileWideImageAndText01", 1, 1, 1),
        TileWide310x150ImageAndText01: inheritImageAndTextTileTemplate("TileWide310x150ImageAndText01", 2, 1, 1, "TileWideImageAndText01"),
        TileWideImageAndText02: inheritImageAndTextTileTemplate("TileWideImageAndText02", 1, 1, 2),
        TileWide310x150ImageAndText02: inheritImageAndTextTileTemplate("TileWide310x150ImageAndText02", 2, 1, 2, "TileWideImageAndText02"),
        TileWideSmallImageAndText01: inheritImageAndTextTileTemplate("TileWideSmallImageAndText01", 1, 1, 1),
        TileWide310x150SmallImageAndText01: inheritImageAndTextTileTemplate("TileWide310x150SmallImageAndText01", 2, 1, 1, "TileWideSmallImageAndText01"),
        TileWideSmallImageAndText02: inheritImageAndTextTileTemplate("TileWideSmallImageAndText02", 1, 1, 5),
        TileWide310x150SmallImageAndText02: inheritImageAndTextTileTemplate("TileWide310x150SmallImageAndText02", 2, 1, 5, "TileWideSmallImageAndText02"),
        TileWideSmallImageAndText03: inheritImageAndTextTileTemplate("TileWideSmallImageAndText03", 1, 1, 1),
        TileWide310x150SmallImageAndText03: inheritImageAndTextTileTemplate("TileWide310x150SmallImageAndText03", 2, 1, 1, "TileWideSmallImageAndText03"),
        TileWideSmallImageAndText04: inheritImageAndTextTileTemplate("TileWideSmallImageAndText04", 1, 1, 2),
        TileWide310x150SmallImageAndText04: inheritImageAndTextTileTemplate("TileWide310x150SmallImageAndText04", 2, 1, 2, "TileWideSmallImageAndText04"),
        TileWideSmallImageAndText05: inheritImageAndTextTileTemplate("TileWideSmallImageAndText05", 1, 1, 2),
        TileWide310x150SmallImageAndText05: inheritImageAndTextTileTemplate("TileWide310x150SmallImageAndText05", 2, 1, 2, "TileWideSmallImageAndText05"),
        TileWidePeekImageCollection01: inheritImageAndTextTileTemplate("TileWidePeekImageCollection01", 1, 5, 2),
        TileWide310x150PeekImageCollection01: inheritImageAndTextTileTemplate("TileWide310x150PeekImageCollection01", 2, 5, 2, "TileWidePeekImageCollection01"),
        TileWidePeekImageCollection02: inheritImageAndTextTileTemplate("TileWidePeekImageCollection02", 1, 5, 5),
        TileWide310x150PeekImageCollection02: inheritImageAndTextTileTemplate("TileWide310x150PeekImageCollection02", 2, 5, 5, "TileWidePeekImageCollection02"),
        TileWidePeekImageCollection03: inheritImageAndTextTileTemplate("TileWidePeekImageCollection03", 1, 5, 1),
        TileWide310x150PeekImageCollection03: inheritImageAndTextTileTemplate("TileWide310x150PeekImageCollection03", 2, 5, 1, "TileWidePeekImageCollection03"),
        TileWidePeekImageCollection04: inheritImageAndTextTileTemplate("TileWidePeekImageCollection04", 1, 5, 1),
        TileWide310x150PeekImageCollection04: inheritImageAndTextTileTemplate("TileWide310x150PeekImageCollection04", 2, 5, 1, "TileWidePeekImageCollection04"),
        TileWidePeekImageCollection05: inheritImageAndTextTileTemplate("TileWidePeekImageCollection05", 1, 6, 2),
        TileWide310x150PeekImageCollection05: inheritImageAndTextTileTemplate("TileWide310x150PeekImageCollection05", 2, 6, 2, "TileWidePeekImageCollection05"),
        TileWidePeekImageCollection06: inheritImageAndTextTileTemplate("TileWidePeekImageCollection06", 1, 6, 1),
        TileWide310x150PeekImageCollection06: inheritImageAndTextTileTemplate("TileWide310x150PeekImageCollection06", 2, 6, 1, "TileWidePeekImageCollection06"),
        TileWidePeekImageAndText01: inheritImageAndTextTileTemplate("TileWidePeekImageAndText01", 1, 1, 1),
        TileWide310x150PeekImageAndText01: inheritImageAndTextTileTemplate("TileWide310x150PeekImageAndText01", 2, 1, 1, "TileWidePeekImageAndText01"),
        TileWidePeekImageAndText02: inheritImageAndTextTileTemplate("TileWidePeekImageAndText02", 1, 1, 5),
        TileWide310x150PeekImageAndText02: inheritImageAndTextTileTemplate("TileWide310x150PeekImageAndText02", 2, 1, 5, "TileWidePeekImageAndText02"),
        TileWidePeekImage01: inheritImageAndTextTileTemplate("TileWidePeekImage01", 1, 1, 2),
        TileWide310x150PeekImage01: inheritImageAndTextTileTemplate("TileWide310x150PeekImage01", 2, 1, 2, "TileWidePeekImage01"),
        TileWidePeekImage02: inheritImageAndTextTileTemplate("TileWidePeekImage02", 1, 1, 5),
        TileWide310x150PeekImage02: inheritImageAndTextTileTemplate("TileWide310x150PeekImage02", 2, 1, 5, "TileWidePeekImage02"),
        TileWidePeekImage03: inheritImageAndTextTileTemplate("TileWidePeekImage03", 1, 1, 1),
        TileWide310x150PeekImage03: inheritImageAndTextTileTemplate("TileWide310x150PeekImage03", 2, 1, 1, "TileWidePeekImage03"),
        TileWidePeekImage04: inheritImageAndTextTileTemplate("TileWidePeekImage04", 1, 1, 1),
        TileWide310x150PeekImage04: inheritImageAndTextTileTemplate("TileWide310x150PeekImage04", 2, 1, 1, "TileWidePeekImage04"),
        TileWidePeekImage05: inheritImageAndTextTileTemplate("TileWidePeekImage05", 1, 2, 2),
        TileWide310x150PeekImage05: inheritImageAndTextTileTemplate("TileWide310x150PeekImage05", 2, 2, 2, "TileWidePeekImage05"),
        TileWidePeekImage06: inheritImageAndTextTileTemplate("TileWidePeekImage06", 1, 2, 1),
        TileWide310x150PeekImage06: inheritImageAndTextTileTemplate("TileWide310x150PeekImage06", 2, 2, 1, "TileWidePeekImage06"),
        TileSquare310x310Text01: inheritTextTileTemplate("TileSquare310x310Text01", 2, 10),
        TileSquare310x310Text02: inheritTextTileTemplate("TileSquare310x310Text02", 2, 19),
        TileSquare310x310Text03: inheritTextTileTemplate("TileSquare310x310Text03", 2, 11),
        TileSquare310x310Text04: inheritTextTileTemplate("TileSquare310x310Text04", 2, 22),
        TileSquare310x310Text05: inheritTextTileTemplate("TileSquare310x310Text05", 2, 19),
        TileSquare310x310Text06: inheritTextTileTemplate("TileSquare310x310Text06", 2, 22),
        TileSquare310x310Text07: inheritTextTileTemplate("TileSquare310x310Text07", 2, 19),
        TileSquare310x310Text08: inheritTextTileTemplate("TileSquare310x310Text08", 2, 22),
        TileSquare310x310Text09: inheritTextTileTemplate("TileSquare310x310Text09", 2, 5),
        TileSquare310x310TextList01: inheritTextTileTemplate("TileSquare310x310TextList01", 2, 9),
        TileSquare310x310TextList02: inheritTextTileTemplate("TileSquare310x310TextList02", 2, 3),
        TileSquare310x310TextList03: inheritTextTileTemplate("TileSquare310x310TextList03", 2, 6),
        TileSquare310x310BlockAndText01: inheritTextTileTemplate("TileSquare310x310BlockAndText01", 2, 9),
        TileSquare310x310Image: inheritImageTileTemplate("TileSquare310x310Image", 2, 1),
        TileSquare310x310ImageCollection: inheritImageTileTemplate("TileSquare310x310ImageCollection", 2, 5),
        TileSquare310x310BlockAndText02: inheritImageAndTextTileTemplate("TileSquare310x310BlockAndText02", 2, 1, 7),
        TileSquare310x310ImageAndText01: inheritImageAndTextTileTemplate("TileSquare310x310ImageAndText01", 2, 1, 1),
        TileSquare310x310ImageAndText02: inheritImageAndTextTileTemplate("TileSquare310x310ImageAndText02", 2, 1, 2),
        TileSquare310x310ImageAndTextOverlay01: inheritImageAndTextTileTemplate("TileSquare310x310ImageAndTextOverlay01", 2, 1, 1),
        TileSquare310x310ImageAndTextOverlay02: inheritImageAndTextTileTemplate("TileSquare310x310ImageAndTextOverlay02", 2, 1, 2),
        TileSquare310x310ImageAndTextOverlay03: inheritImageAndTextTileTemplate("TileSquare310x310ImageAndTextOverlay03", 2, 1, 4),
        TileSquare310x310ImageCollectionAndText01: inheritImageAndTextTileTemplate("TileSquare310x310ImageCollectionAndText01", 2, 5, 1),
        TileSquare310x310ImageCollectionAndText02: inheritImageAndTextTileTemplate("TileSquare310x310ImageCollectionAndText02", 2, 5, 2),
        TileSquare310x310SmallImagesAndTextList01: inheritImageAndTextTileTemplate("TileSquare310x310SmallImagesAndTextList01", 2, 3, 9),
        TileSquare310x310SmallImagesAndTextList02: inheritImageAndTextTileTemplate("TileSquare310x310SmallImagesAndTextList02", 2, 3, 3),
        TileSquare310x310SmallImagesAndTextList03: inheritImageAndTextTileTemplate("TileSquare310x310SmallImagesAndTextList03", 2, 3, 6),
        TileSquare310x310SmallImagesAndTextList04: inheritImageAndTextTileTemplate("TileSquare310x310SmallImagesAndTextList04", 2, 3, 6),
        TileSquare310x310SmallImagesAndTextList05: inheritImageAndTextTileTemplate("TileSquare310x310SmallImagesAndTextList05", 2, 3, 7),
        TileSquare310x310SmallImageAndText01: inheritImageAndTextTileTemplate("TileSquare310x310SmallImageAndText01", 2, 1, 3),
        TileSquare71x71Image: inheritImageTileTemplate("TileSquare71x71Image", 3, 1),
        TileSquare71x71IconWithBadge: inheritImageTileTemplate("TileSquare71x71IconWithBadge", 3, 1),
        TileSquare150x150IconWithBadge: inheritImageTileTemplate("TileSquare150x150IconWithBadge", 3, 1),
        TileWide310x150IconWithBadgeAndText: inheritImageAndTextTileTemplate("TileWide310x150IconWithBadgeAndText", 3, 1, 3),
    };
    /**
     * 根据模板名称创建磁贴模板实例
     *
     * 该方法会在 {@link TileTemplate.Templates} 注册表中查找匹配的模板，
     * 比较时忽略大小写并自动去除前后空格。
     *
     * @static
     * @memberof TileTemplate
     *
     * @param {string} templateName - 模板名称（例如 "TileSquare150x150Text04"）
     *
     * @returns {TileTemplate|ImageTileTemplate|TextTileTemplate|ImageAndTextTileTemplate|null}
     * 返回匹配的模板实例；如果未找到对应模板则返回 null。
     *
     * @example
     * var template = TileTemplate.getTemplate("TileSquare150x150Text04");
     * if (template) {
     *     template.texts[0] = "Hello";
     * }
     */
    TileTemplate.getTemplate = function(templateName) {
        /// <param name="templateName" type="string" />
        var loweredAndTrimed = (templateName || "").trim().toLowerCase();
        var keys = Object.keys(TileTemplate.Templates);
        for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            if (key.toLowerCase() == loweredAndTrimed) return new TileTemplate.Templates[key]();
        }
        return null;
    };
    /**
     * 磁贴 Binding 构建器
     *
     * 一个 TileBinding 对应 Tile XML 中的一个 <binding> 节点，
     * 内部可以包含多个磁贴模板（用于不同尺寸的磁贴）。
     *
     * @constructor
     * @implements ITileXmlBuild
     *
     * @property {Array<TileTemplate>} tiles
     * 存储磁贴模板实例的集合。
     * 每个元素必须是 TileTemplate 的子类实例。
     */
    function TileBinding() {
        ITileXmlBuild.call(this);
        ISharedTileElementProperties.call(this);
        /** 
         * 磁贴模板集合
         * @type {Array<TileTemplate>}
         */
        var tiles = new Array();
        /**
         * 磁贴模板列表
         * @readonly
         * @type {Array<TileTemplate>}
         */
        Object.defineProperty(this, "tiles", {
            get: function() { return tiles; },
            enumerable: true
        });
        /**
         * 构建 Tile XML 文档
         *
         * @returns {nsxmldom.XmlDocument} XmlDocument 对象
         *
         * @description
         * 遍历 tiles 集合，调用每个模板的 getBinding() 方法，
         * 自动将 <binding> 插入到 <visual> 节点中，
         * 并根据模板版本选择 visual 的 version 属性。
         */
        this.getXml = function() {
            /// <returns type="nsxmldom.XmlDocument" />
            /** @type {number} 当前 Visual 使用的最大模板版本 */
            var maxver = 1;
            tiles.forEach(function(tile) {
                if (tile && tile.version > maxver) maxver = tile.version;
            });
            /** @type {nsxmldom.XmlDocument} */
            var doc = new nsxmldom.XmlDocument();
            doc.loadXml("<tile><visual/></tile>");
            /** @type {nsxmldom.XmlElement} */
            var root = doc.documentElement;
            /** @type {nsxmldom.XmlElement} */
            var visual = root.selectSingleNode("visual");
            if ((this.lang || "").trim().length > 0) visual.setAttribute("lang", this.lang.trim());
            if ((this.baseUri || "").trim().length > 0) visual.setAttribute("baseUri", this.baseUri.trim());
            if ((this.branding || "").trim().length > 0) visual.setAttribute("branding", this.branding.trim());
            if (typeof this.addImageQuery !== "undefined" && typeof this.addImageQuery === "boolean") visual.setAttribute("addImageQuery", this.addImageQuery);
            if ((this.contentId || "").trim().length > 0) visual.setAttribute("contentId", this.contentId.trim());
            if (maxver > 1) visual.setAttribute("version", maxver.toString());
            for (var i = 0; i < tiles.length; i++) {
                var tile = tiles[i];
                if (!tile || typeof tile.getBinding !== "function") continue;
                /** @type {nsxmldom.XmlElement} */
                var bindingNode = tile.getBinding();
                // 注意：bindingNode 属于自己的 XmlDocument，需要导入到当前文档
                bindingNode = doc.importNode(bindingNode, true);
                visual.appendChild(bindingNode);
            }
            return doc;
        };
        /**
         * 获取 Tile XML 字符串
         *
         * @returns {string}
         */
        this.getXmlString = function() {
            /// <returns type="string" />
            return this.getXml().getXml();
        };
    }
    /**
     * 动态磁贴工具命名空间
     * @namespace LiveTile
     * @property {TileTemplate} TileTemplate 磁贴模板类
     * @property {TileBinding} TileBinding 磁贴 Binding 类
     * @property {TileBranding} TileBranding 磁贴品牌枚举
     */
    global.LiveTile = {
        TileTemplate: TileTemplate,
        TileBinding: TileBinding,
        TileBranding: tileBranding
    };
})(this);