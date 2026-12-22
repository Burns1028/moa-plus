window.__ModuleLoader__.load({
	id: "dsh-plugin-project-mode",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		let react = require("react");
		react = __toESM(react, 1);
		let zod = require("zod");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react_jsx_runtime = require("react/jsx-runtime");
		let react_dom = require("react-dom");
		// ../../node_modules/@deepseek-ai/dsh-typert-protocol/lib/types/remote-info.js
		/** Lazy assembly of generated Remote definitions using caller-supplied Zod; no runtime imports. */
		/**
		* Retain one generated definition per endpoint without constructing parsers or projections.
		* The class instance builds its shared descriptor/method index on first access;
		* input schemas and JSON Schema projections are cached only when requested.
		* @param spec - compiler-produced method facts and Zod factories.
		* @param zod - the generated artifact's Zod runtime for named-input parsers.
		* @returns a lazy, mountable info instance with no registration or transport effects.
		*/
		function createTypertRemoteInfo(spec, zod) {
			return new RemoteInfo(spec, zod);
		}
		var RemoteInfo = class {
			spec;
			zod;
			index;
			constructor(spec, zod) {
				this.spec = spec;
				this.zod = zod;
			}
			get package() {
				return this.spec.package;
			}
			get descriptors() {
				return this.resolve().descriptors;
			}
			get methods() {
				return this.resolve().methods;
			}
			resolve() {
				if (this.index !== void 0) return this.index;
				const zod = this.zod;
				const descriptors = [];
				const methods = Object.create(null);
				for (const [endpoint, definition] of Object.entries(this.spec.methods)) {
					const separator = endpoint.indexOf("/");
					const namespace = endpoint.slice(0, separator);
					const method = endpoint.slice(separator + 1);
					const parameters = definition.parameters.map((parameter) => ({
						...parameter,
						wire: parameter.wire ?? parameter.name
					}));
					const descriptor = {
						...definition,
						id: `${this.spec.package}#${endpoint}`,
						namespace,
						method,
						parameters,
						result: definition.result.description === void 0 ? definition.result : new ResultValue(definition.result)
					};
					if (definition.invocation.kind === "direct") {
						const inputs = [];
						methods[endpoint] = Object.assign(descriptor, {
							input(options) {
								const strict = options?.strict === true;
								return inputs[strict ? 1 : 0] ??= new NamedInput(parameters, strict, zod);
							},
							invoke(remote, input, signal) {
								const named = input;
								const values = parameters.map((parameter) => named[parameter.wire]);
								if (definition.cancellation !== void 0) values.push(signal);
								const receiver = Reflect.get(remote, namespace);
								return Reflect.get(receiver, method).apply(receiver, values);
							}
						});
					}
					descriptors.push(descriptor);
				}
				return this.index = {
					descriptors,
					methods
				};
			}
		};
		function optional(parameter) {
			return parameter.source === "json" && parameter.acceptsUndefined === true;
		}
		var NamedInput = class {
			parameters;
			strict;
			zod;
			schema;
			projection;
			constructor(parameters, strict, zod) {
				this.parameters = parameters;
				this.strict = strict;
				this.zod = zod;
			}
			codec(parameter) {
				return this.strict ? parameter.strictCodec : parameter.codec;
			}
			create = () => this.schema ??= this.zod.strictObject(Object.fromEntries(this.parameters.map((parameter) => {
				const value = this.codec(parameter).create();
				return [parameter.wire, optional(parameter) ? value.optional() : value.nonoptional()];
			})));
			get jsonSchema() {
				return this.project().jsonSchema;
			}
			get jsonSchemaError() {
				return this.project().jsonSchemaError;
			}
			project() {
				if (this.projection !== void 0) return this.projection;
				const unavailable = this.parameters.find((parameter) => this.codec(parameter).jsonSchema === void 0);
				if (unavailable !== void 0) return this.projection = { jsonSchemaError: this.codec(unavailable).jsonSchemaError ?? `No JSON Schema for parameter ${unavailable.wire}` };
				return this.projection = { jsonSchema: {
					type: "object",
					properties: Object.fromEntries(this.parameters.map((parameter) => [parameter.wire, {
						...this.codec(parameter).jsonSchema,
						...parameter.description === void 0 ? {} : { description: parameter.description }
					}])),
					required: this.parameters.filter((parameter) => !optional(parameter)).map((parameter) => parameter.wire),
					additionalProperties: false
				} };
			}
		};
		var ResultValue = class {
			spec;
			projection;
			constructor(spec) {
				this.spec = spec;
			}
			get mode() {
				return this.spec.mode;
			}
			get typeSymbol() {
				return this.spec.typeSymbol;
			}
			get create() {
				return this.spec.create;
			}
			get decode() {
				return this.spec.decode;
			}
			get encode() {
				return this.spec.encode;
			}
			get description() {
				return this.spec.description;
			}
			get jsonSchemaError() {
				return this.spec.jsonSchemaError;
			}
			get jsonSchema() {
				if (this.projection === void 0) {
					const schema = this.spec.jsonSchema;
					this.projection = { value: schema === void 0 ? void 0 : {
						...schema,
						description: this.spec.description
					} };
				}
				return this.projection.value;
			}
		};
		// lib/typert.remote-client.js
		let dsh_plugin_project_mode_projectMode_catalog_result$schema$value;
		const dsh_plugin_project_mode_projectMode_catalog_result$schema = () => dsh_plugin_project_mode_projectMode_catalog_result$schema$value ??= zod.z.array(zod.z.object({
			"project": zod.z.object({
				"version": zod.z.literal(1),
				"id": zod.z.string(),
				"coordinatorSessionId": zod.z.string(),
				"workspaceId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"workspacePath": zod.z.string(),
				"paths": zod.z.union([zod.z.object({
					"root": zod.z.string(),
					"reports": zod.z.string()
				}), zod.z.object({
					"root": zod.z.string(),
					"context": zod.z.string(),
					"notes": zod.z.string(),
					"archived": zod.z.string(),
					"index": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("New index; older records are resolved without rewriting their documents.")
				})]),
				"mode": zod.z.union([zod.z.literal("enabled"), zod.z.literal("disabled")]),
				"modeLocked": zod.z.union([
					zod.z.undefined(),
					zod.z.literal(false),
					zod.z.literal(true)
				]).optional().describe("Project identity becomes permanent when this Session starts a turn."),
				"revision": zod.z.number(),
				"createdAt": zod.z.number(),
				"updatedAt": zod.z.number()
			}),
			"workers": zod.z.array(zod.z.object({
				"workerId": zod.z.string(),
				"parentSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Actual native direct parent; older direct-child snapshots omit this field."),
				"name": zod.z.string(),
				"role": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"workspaceMode": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("shared"),
					zod.z.literal("isolated")
				]).optional(),
				"workspaceBranch": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"effort": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("low"),
					zod.z.literal("medium"),
					zod.z.literal("high")
				]).optional(),
				"model": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"startedAt": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"lifecycle": zod.z.union([
					zod.z.literal("provisioning"),
					zod.z.literal("active"),
					zod.z.literal("deleting"),
					zod.z.literal("deleted"),
					zod.z.literal("provision-failed")
				]),
				"status": zod.z.union([
					zod.z.literal(null),
					zod.z.literal("busy"),
					zod.z.literal("idle")
				]),
				"availability": zod.z.union([
					zod.z.literal("live"),
					zod.z.literal("cold"),
					zod.z.literal("unavailable")
				]),
				"queueLength": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"pendingSteerCount": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"phase": zod.z.union([
					zod.z.literal("idle"),
					zod.z.literal("starting"),
					zod.z.literal("working"),
					zod.z.literal("waiting-user"),
					zod.z.literal("stopping"),
					zod.z.literal("failed"),
					zod.z.literal("stopped"),
					zod.z.literal("disconnected")
				]),
				"progressText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"updatedAt": zod.z.number(),
				"activity": zod.z.union([
					zod.z.undefined(),
					zod.z.literal(null),
					zod.z.object({
						"observedThroughSeq": zod.z.number(),
						"tools": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.object({
							"seq": zod.z.number(),
							"name": zod.z.string(),
							"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"description": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"isError": zod.z.boolean()
						}))]).optional().describe("Committed results in this Worker's latest turn. Text is read separately."),
						"latestInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Latest committed task/dialogue input, not a guessed task summary."),
						"lastUserInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Most recent committed or still-pending human input; excludes withdrawn input."),
						"pendingUserInputs": zod.z.array(zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})),
						"pendingUserInputCount": zod.z.number()
					})
				]).optional().describe("Present on list/get; null means native activity could not be observed.")
			})),
			"turnMemberships": zod.z.array(zod.z.object({
				"projectId": zod.z.string(),
				"coordinatorSessionId": zod.z.string(),
				"coordinatorTurn": zod.z.number(),
				"segmentStartSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional().describe("Native human user/message (or turn/start fallback) seq; never a business turn."),
				"participationSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional().describe("Native coordinator evidence at the first accepted assignment/result."),
				"participationKind": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("spawn"),
					zod.z.literal("send"),
					zod.z.literal("result")
				]).optional(),
				"completionIds": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.string())]).optional(),
				"workerId": zod.z.string(),
				"firstOperationId": zod.z.string(),
				"firstCallId": zod.z.string(),
				"order": zod.z.number()
			})),
			"closedTurnOutcomes": zod.z.array(zod.z.object({
				"coordinatorSessionId": zod.z.string(),
				"coordinatorTurn": zod.z.number(),
				"segmentStartSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"workerId": zod.z.string(),
				"status": zod.z.union([
					zod.z.literal("deleted"),
					zod.z.literal("failed"),
					zod.z.literal("stopped"),
					zod.z.literal("completed"),
					zod.z.literal("continued")
				]),
				"completionIds": zod.z.array(zod.z.string()),
				"lastResultMessageId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"lastResultSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"summary": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
			})),
			"coordinatorTurn": zod.z.union([zod.z.literal(null), zod.z.object({
				"sessionId": zod.z.string(),
				"turn": zod.z.number(),
				"phase": zod.z.union([
					zod.z.literal("working"),
					zod.z.literal("failed"),
					zod.z.literal("waiting-workers"),
					zod.z.literal("reviewing-results"),
					zod.z.literal("closing"),
					zod.z.literal("closed"),
					zod.z.literal("interrupted")
				]),
				"workerIds": zod.z.array(zod.z.string()),
				"unresolvedOperationIds": zod.z.array(zod.z.string()),
				"pendingAssignmentIds": zod.z.array(zod.z.string()),
				"runningWorkerIds": zod.z.array(zod.z.string()),
				"queuedWorkerIds": zod.z.array(zod.z.string()),
				"undeliveredCompletionIds": zod.z.array(zod.z.string()),
				"unconsumedCompletionIds": zod.z.array(zod.z.string()),
				"pendingSteerCount": zod.z.number(),
				"revision": zod.z.number()
			})]),
			"streamEpoch": zod.z.string(),
			"revision": zod.z.number()
		}));
		let dsh_plugin_project_mode_projectMode_control_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_control_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_control_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_control_parameter_1$schema$value;
		const dsh_plugin_project_mode_projectMode_control_parameter_1$schema = () => dsh_plugin_project_mode_projectMode_control_parameter_1$schema$value ??= zod.z.union([
			zod.z.object({
				"action": zod.z.literal("spawn"),
				"name": zod.z.string(),
				"task": zod.z.string(),
				"task_ref": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
			}),
			zod.z.object({ "action": zod.z.literal("list") }),
			zod.z.object({
				"action": zod.z.literal("send"),
				"worker_id": zod.z.string(),
				"message": zod.z.string(),
				"delivery": zod.z.union([zod.z.literal("steer"), zod.z.literal("queue")]),
				"task_ref": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
			}),
			zod.z.object({
				"action": zod.z.literal("get"),
				"worker_id": zod.z.string()
			}),
			zod.z.object({
				"action": zod.z.literal("interrupt"),
				"worker_id": zod.z.string()
			}),
			zod.z.object({
				"action": zod.z.literal("delete"),
				"worker_id": zod.z.string()
			}),
			zod.z.object({
				"action": zod.z.literal("history"),
				"worker_id": zod.z.string(),
				"offset": zod.z.number(),
				"limit": zod.z.number()
			})
		]);
		let dsh_plugin_project_mode_projectMode_control_parameter_2$schema$value;
		const dsh_plugin_project_mode_projectMode_control_parameter_2$schema = () => dsh_plugin_project_mode_projectMode_control_parameter_2$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_control_result$schema$value;
		const dsh_plugin_project_mode_projectMode_control_result$schema = () => dsh_plugin_project_mode_projectMode_control_result$schema$value ??= zod.z.union([
			zod.z.object({
				"workerId": zod.z.string(),
				"parentSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Actual native direct parent; older direct-child snapshots omit this field."),
				"name": zod.z.string(),
				"role": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"workspaceMode": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("shared"),
					zod.z.literal("isolated")
				]).optional(),
				"workspaceBranch": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"effort": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("low"),
					zod.z.literal("medium"),
					zod.z.literal("high")
				]).optional(),
				"model": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"startedAt": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"lifecycle": zod.z.union([
					zod.z.literal("provisioning"),
					zod.z.literal("active"),
					zod.z.literal("deleting"),
					zod.z.literal("deleted"),
					zod.z.literal("provision-failed")
				]),
				"status": zod.z.union([
					zod.z.literal(null),
					zod.z.literal("busy"),
					zod.z.literal("idle")
				]),
				"availability": zod.z.union([
					zod.z.literal("live"),
					zod.z.literal("cold"),
					zod.z.literal("unavailable")
				]),
				"queueLength": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"pendingSteerCount": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"phase": zod.z.union([
					zod.z.literal("idle"),
					zod.z.literal("starting"),
					zod.z.literal("working"),
					zod.z.literal("waiting-user"),
					zod.z.literal("stopping"),
					zod.z.literal("failed"),
					zod.z.literal("stopped"),
					zod.z.literal("disconnected")
				]),
				"progressText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"updatedAt": zod.z.number(),
				"activity": zod.z.union([
					zod.z.undefined(),
					zod.z.literal(null),
					zod.z.object({
						"observedThroughSeq": zod.z.number(),
						"tools": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.object({
							"seq": zod.z.number(),
							"name": zod.z.string(),
							"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"description": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"isError": zod.z.boolean()
						}))]).optional().describe("Committed results in this Worker's latest turn. Text is read separately."),
						"latestInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Latest committed task/dialogue input, not a guessed task summary."),
						"lastUserInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Most recent committed or still-pending human input; excludes withdrawn input."),
						"pendingUserInputs": zod.z.array(zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})),
						"pendingUserInputCount": zod.z.number()
					})
				]).optional().describe("Present on list/get; null means native activity could not be observed.")
			}),
			zod.z.array(zod.z.object({
				"workerId": zod.z.string(),
				"parentSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Actual native direct parent; older direct-child snapshots omit this field."),
				"name": zod.z.string(),
				"role": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"workspaceMode": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("shared"),
					zod.z.literal("isolated")
				]).optional(),
				"workspaceBranch": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"effort": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("low"),
					zod.z.literal("medium"),
					zod.z.literal("high")
				]).optional(),
				"model": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"startedAt": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"lifecycle": zod.z.union([
					zod.z.literal("provisioning"),
					zod.z.literal("active"),
					zod.z.literal("deleting"),
					zod.z.literal("deleted"),
					zod.z.literal("provision-failed")
				]),
				"status": zod.z.union([
					zod.z.literal(null),
					zod.z.literal("busy"),
					zod.z.literal("idle")
				]),
				"availability": zod.z.union([
					zod.z.literal("live"),
					zod.z.literal("cold"),
					zod.z.literal("unavailable")
				]),
				"queueLength": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"pendingSteerCount": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"phase": zod.z.union([
					zod.z.literal("idle"),
					zod.z.literal("starting"),
					zod.z.literal("working"),
					zod.z.literal("waiting-user"),
					zod.z.literal("stopping"),
					zod.z.literal("failed"),
					zod.z.literal("stopped"),
					zod.z.literal("disconnected")
				]),
				"progressText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"updatedAt": zod.z.number(),
				"activity": zod.z.union([
					zod.z.undefined(),
					zod.z.literal(null),
					zod.z.object({
						"observedThroughSeq": zod.z.number(),
						"tools": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.object({
							"seq": zod.z.number(),
							"name": zod.z.string(),
							"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"description": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"isError": zod.z.boolean()
						}))]).optional().describe("Committed results in this Worker's latest turn. Text is read separately."),
						"latestInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Latest committed task/dialogue input, not a guessed task summary."),
						"lastUserInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Most recent committed or still-pending human input; excludes withdrawn input."),
						"pendingUserInputs": zod.z.array(zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})),
						"pendingUserInputCount": zod.z.number()
					})
				]).optional().describe("Present on list/get; null means native activity could not be observed.")
			})),
			zod.z.object({
				"operationId": zod.z.string(),
				"workerId": zod.z.string(),
				"accepted": zod.z.literal(true),
				"assignmentId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"messageId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"coordinatorTurn": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"delivery": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("steer"),
					zod.z.literal("queue")
				]).optional(),
				"queuedWorkPolicy": zod.z.union([zod.z.undefined(), zod.z.literal("native-preserve")]).optional(),
				"lifecycle": zod.z.union([zod.z.undefined(), zod.z.literal("deleted")]).optional(),
				"historyRetained": zod.z.union([zod.z.undefined(), zod.z.literal(true)]).optional()
			}),
			zod.z.object({
				"workerId": zod.z.string(),
				"status": zod.z.union([
					zod.z.literal(null),
					zod.z.literal("busy"),
					zod.z.literal("idle")
				]),
				"offset": zod.z.number(),
				"limit": zod.z.number(),
				"total": zod.z.number(),
				"messages": zod.z.array(zod.z.object({
					"index": zod.z.number().describe("Zero-based position from newest in this observed dialogue."),
					"id": zod.z.string(),
					"seq": zod.z.number(),
					"turn": zod.z.number(),
					"role": zod.z.union([zod.z.literal("user"), zod.z.literal("assistant")]),
					"text": zod.z.string(),
					"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
						"type": zod.z.literal("file"),
						"attachment": zod.z.object({
							"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
							"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
							"bytes": zod.z.number().describe("Exact byte length.")
						}),
						"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
					}), zod.z.object({
						"type": zod.z.literal("image"),
						"attachment": zod.z.object({
							"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
							"mediaType": zod.z.union([
								zod.z.literal("image/png"),
								zod.z.literal("image/jpeg"),
								zod.z.literal("image/webp"),
								zod.z.literal("image/gif")
							]).describe("Media type verified from the stored bytes."),
							"bytes": zod.z.number().describe("Exact encoded byte length."),
							"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
							"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
							"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
							"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
								"width": zod.z.number(),
								"height": zod.z.number()
							})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
						}),
						"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
					})]))]).optional()
				})),
				"observedThroughSeq": zod.z.number()
			})
		]);
		let dsh_plugin_project_mode_projectMode_follow_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_follow_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_follow_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_follow_result$schema$value;
		const dsh_plugin_project_mode_projectMode_follow_result$schema = () => dsh_plugin_project_mode_projectMode_follow_result$schema$value ??= zod.z.object({
			"type": zod.z.literal("baseline"),
			"value": zod.z.object({
				"project": zod.z.object({
					"version": zod.z.literal(1),
					"id": zod.z.string(),
					"coordinatorSessionId": zod.z.string(),
					"workspaceId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"workspacePath": zod.z.string(),
					"paths": zod.z.union([zod.z.object({
						"root": zod.z.string(),
						"reports": zod.z.string()
					}), zod.z.object({
						"root": zod.z.string(),
						"context": zod.z.string(),
						"notes": zod.z.string(),
						"archived": zod.z.string(),
						"index": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("New index; older records are resolved without rewriting their documents.")
					})]),
					"mode": zod.z.union([zod.z.literal("enabled"), zod.z.literal("disabled")]),
					"modeLocked": zod.z.union([
						zod.z.undefined(),
						zod.z.literal(false),
						zod.z.literal(true)
					]).optional().describe("Project identity becomes permanent when this Session starts a turn."),
					"revision": zod.z.number(),
					"createdAt": zod.z.number(),
					"updatedAt": zod.z.number()
				}),
				"workers": zod.z.array(zod.z.object({
					"workerId": zod.z.string(),
					"parentSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Actual native direct parent; older direct-child snapshots omit this field."),
					"name": zod.z.string(),
					"role": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"workspaceMode": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("shared"),
						zod.z.literal("isolated")
					]).optional(),
					"workspaceBranch": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"effort": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("low"),
						zod.z.literal("medium"),
						zod.z.literal("high")
					]).optional(),
					"model": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"startedAt": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
					"lifecycle": zod.z.union([
						zod.z.literal("provisioning"),
						zod.z.literal("active"),
						zod.z.literal("deleting"),
						zod.z.literal("deleted"),
						zod.z.literal("provision-failed")
					]),
					"status": zod.z.union([
						zod.z.literal(null),
						zod.z.literal("busy"),
						zod.z.literal("idle")
					]),
					"availability": zod.z.union([
						zod.z.literal("live"),
						zod.z.literal("cold"),
						zod.z.literal("unavailable")
					]),
					"queueLength": zod.z.union([zod.z.literal(null), zod.z.number()]),
					"pendingSteerCount": zod.z.union([zod.z.literal(null), zod.z.number()]),
					"phase": zod.z.union([
						zod.z.literal("idle"),
						zod.z.literal("starting"),
						zod.z.literal("working"),
						zod.z.literal("waiting-user"),
						zod.z.literal("stopping"),
						zod.z.literal("failed"),
						zod.z.literal("stopped"),
						zod.z.literal("disconnected")
					]),
					"progressText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"updatedAt": zod.z.number(),
					"activity": zod.z.union([
						zod.z.undefined(),
						zod.z.literal(null),
						zod.z.object({
							"observedThroughSeq": zod.z.number(),
							"tools": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.object({
								"seq": zod.z.number(),
								"name": zod.z.string(),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
								"description": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
								"isError": zod.z.boolean()
							}))]).optional().describe("Committed results in this Worker's latest turn. Text is read separately."),
							"latestInput": zod.z.union([zod.z.undefined(), zod.z.object({
								"messageId": zod.z.string(),
								"actor": zod.z.union([
									zod.z.literal("user"),
									zod.z.literal("coordinator"),
									zod.z.literal("other")
								]),
								"text": zod.z.string(),
								"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
									"type": zod.z.literal("file"),
									"attachment": zod.z.object({
										"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
										"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
										"bytes": zod.z.number().describe("Exact byte length.")
									}),
									"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
								}), zod.z.object({
									"type": zod.z.literal("image"),
									"attachment": zod.z.object({
										"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
										"mediaType": zod.z.union([
											zod.z.literal("image/png"),
											zod.z.literal("image/jpeg"),
											zod.z.literal("image/webp"),
											zod.z.literal("image/gif")
										]).describe("Media type verified from the stored bytes."),
										"bytes": zod.z.number().describe("Exact encoded byte length."),
										"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
										"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
										"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
										"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
											"width": zod.z.number(),
											"height": zod.z.number()
										})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
									}),
									"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
								})]))]).optional(),
								"truncated": zod.z.boolean(),
								"state": zod.z.union([
									zod.z.literal("committed"),
									zod.z.literal("pending-steer"),
									zod.z.literal("pending-queue")
								]),
								"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
								"time": zod.z.number()
							})]).optional().describe("Latest committed task/dialogue input, not a guessed task summary."),
							"lastUserInput": zod.z.union([zod.z.undefined(), zod.z.object({
								"messageId": zod.z.string(),
								"actor": zod.z.union([
									zod.z.literal("user"),
									zod.z.literal("coordinator"),
									zod.z.literal("other")
								]),
								"text": zod.z.string(),
								"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
									"type": zod.z.literal("file"),
									"attachment": zod.z.object({
										"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
										"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
										"bytes": zod.z.number().describe("Exact byte length.")
									}),
									"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
								}), zod.z.object({
									"type": zod.z.literal("image"),
									"attachment": zod.z.object({
										"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
										"mediaType": zod.z.union([
											zod.z.literal("image/png"),
											zod.z.literal("image/jpeg"),
											zod.z.literal("image/webp"),
											zod.z.literal("image/gif")
										]).describe("Media type verified from the stored bytes."),
										"bytes": zod.z.number().describe("Exact encoded byte length."),
										"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
										"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
										"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
										"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
											"width": zod.z.number(),
											"height": zod.z.number()
										})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
									}),
									"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
								})]))]).optional(),
								"truncated": zod.z.boolean(),
								"state": zod.z.union([
									zod.z.literal("committed"),
									zod.z.literal("pending-steer"),
									zod.z.literal("pending-queue")
								]),
								"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
								"time": zod.z.number()
							})]).optional().describe("Most recent committed or still-pending human input; excludes withdrawn input."),
							"pendingUserInputs": zod.z.array(zod.z.object({
								"messageId": zod.z.string(),
								"actor": zod.z.union([
									zod.z.literal("user"),
									zod.z.literal("coordinator"),
									zod.z.literal("other")
								]),
								"text": zod.z.string(),
								"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
									"type": zod.z.literal("file"),
									"attachment": zod.z.object({
										"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
										"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
										"bytes": zod.z.number().describe("Exact byte length.")
									}),
									"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
								}), zod.z.object({
									"type": zod.z.literal("image"),
									"attachment": zod.z.object({
										"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
										"mediaType": zod.z.union([
											zod.z.literal("image/png"),
											zod.z.literal("image/jpeg"),
											zod.z.literal("image/webp"),
											zod.z.literal("image/gif")
										]).describe("Media type verified from the stored bytes."),
										"bytes": zod.z.number().describe("Exact encoded byte length."),
										"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
										"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
										"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
										"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
											"width": zod.z.number(),
											"height": zod.z.number()
										})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
									}),
									"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
								})]))]).optional(),
								"truncated": zod.z.boolean(),
								"state": zod.z.union([
									zod.z.literal("committed"),
									zod.z.literal("pending-steer"),
									zod.z.literal("pending-queue")
								]),
								"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
								"time": zod.z.number()
							})),
							"pendingUserInputCount": zod.z.number()
						})
					]).optional().describe("Present on list/get; null means native activity could not be observed.")
				})),
				"turnMemberships": zod.z.array(zod.z.object({
					"projectId": zod.z.string(),
					"coordinatorSessionId": zod.z.string(),
					"coordinatorTurn": zod.z.number(),
					"segmentStartSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional().describe("Native human user/message (or turn/start fallback) seq; never a business turn."),
					"participationSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional().describe("Native coordinator evidence at the first accepted assignment/result."),
					"participationKind": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("spawn"),
						zod.z.literal("send"),
						zod.z.literal("result")
					]).optional(),
					"completionIds": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.string())]).optional(),
					"workerId": zod.z.string(),
					"firstOperationId": zod.z.string(),
					"firstCallId": zod.z.string(),
					"order": zod.z.number()
				})),
				"closedTurnOutcomes": zod.z.array(zod.z.object({
					"coordinatorSessionId": zod.z.string(),
					"coordinatorTurn": zod.z.number(),
					"segmentStartSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
					"workerId": zod.z.string(),
					"status": zod.z.union([
						zod.z.literal("deleted"),
						zod.z.literal("failed"),
						zod.z.literal("stopped"),
						zod.z.literal("completed"),
						zod.z.literal("continued")
					]),
					"completionIds": zod.z.array(zod.z.string()),
					"lastResultMessageId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"lastResultSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
					"summary": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
				})),
				"coordinatorTurn": zod.z.union([zod.z.literal(null), zod.z.object({
					"sessionId": zod.z.string(),
					"turn": zod.z.number(),
					"phase": zod.z.union([
						zod.z.literal("working"),
						zod.z.literal("failed"),
						zod.z.literal("waiting-workers"),
						zod.z.literal("reviewing-results"),
						zod.z.literal("closing"),
						zod.z.literal("closed"),
						zod.z.literal("interrupted")
					]),
					"workerIds": zod.z.array(zod.z.string()),
					"unresolvedOperationIds": zod.z.array(zod.z.string()),
					"pendingAssignmentIds": zod.z.array(zod.z.string()),
					"runningWorkerIds": zod.z.array(zod.z.string()),
					"queuedWorkerIds": zod.z.array(zod.z.string()),
					"undeliveredCompletionIds": zod.z.array(zod.z.string()),
					"unconsumedCompletionIds": zod.z.array(zod.z.string()),
					"pendingSteerCount": zod.z.number(),
					"revision": zod.z.number()
				})]),
				"streamEpoch": zod.z.string(),
				"revision": zod.z.number()
			})
		});
		let dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1$schema$value;
		const dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1$schema = () => dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_followWorkerParent_result$schema$value;
		const dsh_plugin_project_mode_projectMode_followWorkerParent_result$schema = () => dsh_plugin_project_mode_projectMode_followWorkerParent_result$schema$value ??= zod.z.object({
			"workerId": zod.z.string(),
			"parentSessionId": zod.z.string()
		});
		let dsh_plugin_project_mode_projectMode_history_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_history_parameter_1$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_1$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_1$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_history_parameter_2$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_2$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_2$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_history_parameter_3$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_3$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_3$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_history_result$schema$value;
		const dsh_plugin_project_mode_projectMode_history_result$schema = () => dsh_plugin_project_mode_projectMode_history_result$schema$value ??= zod.z.object({
			"workerId": zod.z.string(),
			"status": zod.z.union([
				zod.z.literal(null),
				zod.z.literal("busy"),
				zod.z.literal("idle")
			]),
			"offset": zod.z.number(),
			"limit": zod.z.number(),
			"total": zod.z.number(),
			"messages": zod.z.array(zod.z.object({
				"index": zod.z.number().describe("Zero-based position from newest in this observed dialogue."),
				"id": zod.z.string(),
				"seq": zod.z.number(),
				"turn": zod.z.number(),
				"role": zod.z.union([zod.z.literal("user"), zod.z.literal("assistant")]),
				"text": zod.z.string(),
				"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
					"type": zod.z.literal("file"),
					"attachment": zod.z.object({
						"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
						"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
						"bytes": zod.z.number().describe("Exact byte length.")
					}),
					"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
				}), zod.z.object({
					"type": zod.z.literal("image"),
					"attachment": zod.z.object({
						"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
						"mediaType": zod.z.union([
							zod.z.literal("image/png"),
							zod.z.literal("image/jpeg"),
							zod.z.literal("image/webp"),
							zod.z.literal("image/gif")
						]).describe("Media type verified from the stored bytes."),
						"bytes": zod.z.number().describe("Exact encoded byte length."),
						"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
						"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
						"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
						"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
							"width": zod.z.number(),
							"height": zod.z.number()
						})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
					}),
					"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
				})]))]).optional()
			})),
			"observedThroughSeq": zod.z.number()
		});
		let dsh_plugin_project_mode_projectMode_mode_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_mode_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_mode_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_mode_result$schema$value;
		const dsh_plugin_project_mode_projectMode_mode_result$schema = () => dsh_plugin_project_mode_projectMode_mode_result$schema$value ??= zod.z.object({
			"sessionId": zod.z.string(),
			"role": zod.z.union([
				zod.z.literal("coordinator"),
				zod.z.literal("ordinary"),
				zod.z.literal("worker")
			]),
			"enabled": zod.z.boolean(),
			"modeLocked": zod.z.union([
				zod.z.undefined(),
				zod.z.literal(false),
				zod.z.literal(true)
			]).optional(),
			"projectId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
			"coordinatorSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
			"paths": zod.z.union([
				zod.z.undefined(),
				zod.z.object({
					"root": zod.z.string(),
					"reports": zod.z.string()
				}),
				zod.z.object({
					"root": zod.z.string(),
					"context": zod.z.string(),
					"notes": zod.z.string(),
					"archived": zod.z.string(),
					"index": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("New index; older records are resolved without rewriting their documents.")
				})
			]).optional(),
			"revision": zod.z.number(),
			"canToggle": zod.z.boolean(),
			"toggleBlockedReason": zod.z.union([
				zod.z.undefined(),
				zod.z.literal("session-mode-locked"),
				zod.z.literal("agent-running"),
				zod.z.literal("workers-active"),
				zod.z.literal("results-pending"),
				zod.z.literal("worker-session"),
				zod.z.literal("runtime-unavailable")
			]).optional()
		});
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_1$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_1$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_1$schema$value ??= zod.z.boolean();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_2$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_2$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_2$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_3$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_3$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_3$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_setEnabled_result$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_result$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_result$schema$value ??= zod.z.object({
			"sessionId": zod.z.string(),
			"role": zod.z.union([
				zod.z.literal("coordinator"),
				zod.z.literal("ordinary"),
				zod.z.literal("worker")
			]),
			"enabled": zod.z.boolean(),
			"modeLocked": zod.z.union([
				zod.z.undefined(),
				zod.z.literal(false),
				zod.z.literal(true)
			]).optional(),
			"projectId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
			"coordinatorSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
			"paths": zod.z.union([
				zod.z.undefined(),
				zod.z.object({
					"root": zod.z.string(),
					"reports": zod.z.string()
				}),
				zod.z.object({
					"root": zod.z.string(),
					"context": zod.z.string(),
					"notes": zod.z.string(),
					"archived": zod.z.string(),
					"index": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("New index; older records are resolved without rewriting their documents.")
				})
			]).optional(),
			"revision": zod.z.number(),
			"canToggle": zod.z.boolean(),
			"toggleBlockedReason": zod.z.union([
				zod.z.undefined(),
				zod.z.literal("session-mode-locked"),
				zod.z.literal("agent-running"),
				zod.z.literal("workers-active"),
				zod.z.literal("results-pending"),
				zod.z.literal("worker-session"),
				zod.z.literal("runtime-unavailable")
			]).optional()
		});
		let dsh_plugin_project_mode_projectMode_snapshot_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_snapshot_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_snapshot_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_snapshot_result$schema$value;
		const dsh_plugin_project_mode_projectMode_snapshot_result$schema = () => dsh_plugin_project_mode_projectMode_snapshot_result$schema$value ??= zod.z.union([zod.z.literal(null), zod.z.object({
			"project": zod.z.object({
				"version": zod.z.literal(1),
				"id": zod.z.string(),
				"coordinatorSessionId": zod.z.string(),
				"workspaceId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"workspacePath": zod.z.string(),
				"paths": zod.z.union([zod.z.object({
					"root": zod.z.string(),
					"reports": zod.z.string()
				}), zod.z.object({
					"root": zod.z.string(),
					"context": zod.z.string(),
					"notes": zod.z.string(),
					"archived": zod.z.string(),
					"index": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("New index; older records are resolved without rewriting their documents.")
				})]),
				"mode": zod.z.union([zod.z.literal("enabled"), zod.z.literal("disabled")]),
				"modeLocked": zod.z.union([
					zod.z.undefined(),
					zod.z.literal(false),
					zod.z.literal(true)
				]).optional().describe("Project identity becomes permanent when this Session starts a turn."),
				"revision": zod.z.number(),
				"createdAt": zod.z.number(),
				"updatedAt": zod.z.number()
			}),
			"workers": zod.z.array(zod.z.object({
				"workerId": zod.z.string(),
				"parentSessionId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Actual native direct parent; older direct-child snapshots omit this field."),
				"name": zod.z.string(),
				"role": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"workspaceMode": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("shared"),
					zod.z.literal("isolated")
				]).optional(),
				"workspaceBranch": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"effort": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("low"),
					zod.z.literal("medium"),
					zod.z.literal("high")
				]).optional(),
				"model": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"startedAt": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"lifecycle": zod.z.union([
					zod.z.literal("provisioning"),
					zod.z.literal("active"),
					zod.z.literal("deleting"),
					zod.z.literal("deleted"),
					zod.z.literal("provision-failed")
				]),
				"status": zod.z.union([
					zod.z.literal(null),
					zod.z.literal("busy"),
					zod.z.literal("idle")
				]),
				"availability": zod.z.union([
					zod.z.literal("live"),
					zod.z.literal("cold"),
					zod.z.literal("unavailable")
				]),
				"queueLength": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"pendingSteerCount": zod.z.union([zod.z.literal(null), zod.z.number()]),
				"phase": zod.z.union([
					zod.z.literal("idle"),
					zod.z.literal("starting"),
					zod.z.literal("working"),
					zod.z.literal("waiting-user"),
					zod.z.literal("stopping"),
					zod.z.literal("failed"),
					zod.z.literal("stopped"),
					zod.z.literal("disconnected")
				]),
				"progressText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"updatedAt": zod.z.number(),
				"activity": zod.z.union([
					zod.z.undefined(),
					zod.z.literal(null),
					zod.z.object({
						"observedThroughSeq": zod.z.number(),
						"tools": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.object({
							"seq": zod.z.number(),
							"name": zod.z.string(),
							"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"description": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
							"isError": zod.z.boolean()
						}))]).optional().describe("Committed results in this Worker's latest turn. Text is read separately."),
						"latestInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Latest committed task/dialogue input, not a guessed task summary."),
						"lastUserInput": zod.z.union([zod.z.undefined(), zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})]).optional().describe("Most recent committed or still-pending human input; excludes withdrawn input."),
						"pendingUserInputs": zod.z.array(zod.z.object({
							"messageId": zod.z.string(),
							"actor": zod.z.union([
								zod.z.literal("user"),
								zod.z.literal("coordinator"),
								zod.z.literal("other")
							]),
							"text": zod.z.string(),
							"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
								"type": zod.z.literal("file"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
									"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
									"bytes": zod.z.number().describe("Exact byte length.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							}), zod.z.object({
								"type": zod.z.literal("image"),
								"attachment": zod.z.object({
									"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
									"mediaType": zod.z.union([
										zod.z.literal("image/png"),
										zod.z.literal("image/jpeg"),
										zod.z.literal("image/webp"),
										zod.z.literal("image/gif")
									]).describe("Media type verified from the stored bytes."),
									"bytes": zod.z.number().describe("Exact encoded byte length."),
									"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
									"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
									"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
									"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
										"width": zod.z.number(),
										"height": zod.z.number()
									})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
								}),
								"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
							})]))]).optional(),
							"truncated": zod.z.boolean(),
							"state": zod.z.union([
								zod.z.literal("committed"),
								zod.z.literal("pending-steer"),
								zod.z.literal("pending-queue")
							]),
							"seq": zod.z.number().describe("Native admission/edit position, or committed message position."),
							"time": zod.z.number()
						})),
						"pendingUserInputCount": zod.z.number()
					})
				]).optional().describe("Present on list/get; null means native activity could not be observed.")
			})),
			"turnMemberships": zod.z.array(zod.z.object({
				"projectId": zod.z.string(),
				"coordinatorSessionId": zod.z.string(),
				"coordinatorTurn": zod.z.number(),
				"segmentStartSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional().describe("Native human user/message (or turn/start fallback) seq; never a business turn."),
				"participationSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional().describe("Native coordinator evidence at the first accepted assignment/result."),
				"participationKind": zod.z.union([
					zod.z.undefined(),
					zod.z.literal("spawn"),
					zod.z.literal("send"),
					zod.z.literal("result")
				]).optional(),
				"completionIds": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.string())]).optional(),
				"workerId": zod.z.string(),
				"firstOperationId": zod.z.string(),
				"firstCallId": zod.z.string(),
				"order": zod.z.number()
			})),
			"closedTurnOutcomes": zod.z.array(zod.z.object({
				"coordinatorSessionId": zod.z.string(),
				"coordinatorTurn": zod.z.number(),
				"segmentStartSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"workerId": zod.z.string(),
				"status": zod.z.union([
					zod.z.literal("deleted"),
					zod.z.literal("failed"),
					zod.z.literal("stopped"),
					zod.z.literal("completed"),
					zod.z.literal("continued")
				]),
				"completionIds": zod.z.array(zod.z.string()),
				"lastResultMessageId": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
				"lastResultSeq": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"summary": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
			})),
			"coordinatorTurn": zod.z.union([zod.z.literal(null), zod.z.object({
				"sessionId": zod.z.string(),
				"turn": zod.z.number(),
				"phase": zod.z.union([
					zod.z.literal("working"),
					zod.z.literal("failed"),
					zod.z.literal("waiting-workers"),
					zod.z.literal("reviewing-results"),
					zod.z.literal("closing"),
					zod.z.literal("closed"),
					zod.z.literal("interrupted")
				]),
				"workerIds": zod.z.array(zod.z.string()),
				"unresolvedOperationIds": zod.z.array(zod.z.string()),
				"pendingAssignmentIds": zod.z.array(zod.z.string()),
				"runningWorkerIds": zod.z.array(zod.z.string()),
				"queuedWorkerIds": zod.z.array(zod.z.string()),
				"undeliveredCompletionIds": zod.z.array(zod.z.string()),
				"unconsumedCompletionIds": zod.z.array(zod.z.string()),
				"pendingSteerCount": zod.z.number(),
				"revision": zod.z.number()
			})]),
			"streamEpoch": zod.z.string(),
			"revision": zod.z.number()
		})]);
		let dsh_plugin_project_mode_projectMode_timeline_parameter_0$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_parameter_0$schema = () => dsh_plugin_project_mode_projectMode_timeline_parameter_0$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_timeline_parameter_1$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_parameter_1$schema = () => dsh_plugin_project_mode_projectMode_timeline_parameter_1$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_timeline_parameter_2$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_parameter_2$schema = () => dsh_plugin_project_mode_projectMode_timeline_parameter_2$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_timeline_result$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_result$schema = () => dsh_plugin_project_mode_projectMode_timeline_result$schema$value ??= zod.z.object({
			"workerId": zod.z.string(),
			"cwd": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
			"status": zod.z.union([
				zod.z.literal(null),
				zod.z.literal("busy"),
				zod.z.literal("idle")
			]),
			"total": zod.z.number(),
			"hasMore": zod.z.boolean(),
			"observedThroughSeq": zod.z.number(),
			"turns": zod.z.array(zod.z.object({
				"turn": zod.z.number(),
				"startedAt": zod.z.number(),
				"finishedAt": zod.z.union([zod.z.undefined(), zod.z.number()]).optional(),
				"outcome": zod.z.union([zod.z.literal(null), zod.z.string()]),
				"inputs": zod.z.array(zod.z.object({
					"id": zod.z.string(),
					"seq": zod.z.number(),
					"time": zod.z.number(),
					"text": zod.z.string(),
					"notice": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("backgroundResult"),
						zod.z.literal("workerResult")
					]).optional().describe("A synthetic continuation label. Internal results stay in the native session."),
					"displayText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("UI-only body without an exactly verified MoA transport/birth identity prefix; text stays original."),
					"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
						"type": zod.z.literal("file"),
						"attachment": zod.z.object({
							"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
							"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
							"bytes": zod.z.number().describe("Exact byte length.")
						}),
						"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
					}), zod.z.object({
						"type": zod.z.literal("image"),
						"attachment": zod.z.object({
							"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
							"mediaType": zod.z.union([
								zod.z.literal("image/png"),
								zod.z.literal("image/jpeg"),
								zod.z.literal("image/webp"),
								zod.z.literal("image/gif")
							]).describe("Media type verified from the stored bytes."),
							"bytes": zod.z.number().describe("Exact encoded byte length."),
							"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
							"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
							"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
							"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
								"width": zod.z.number(),
								"height": zod.z.number()
							})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
						}),
						"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
					})]))]).optional(),
					"actor": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("user"),
						zod.z.literal("coordinator"),
						zod.z.literal("agent")
					]).optional()
				})),
				"outputs": zod.z.array(zod.z.object({
					"id": zod.z.string(),
					"seq": zod.z.number(),
					"time": zod.z.number(),
					"text": zod.z.string(),
					"notice": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("backgroundResult"),
						zod.z.literal("workerResult")
					]).optional().describe("A synthetic continuation label. Internal results stay in the native session."),
					"displayText": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("UI-only body without an exactly verified MoA transport/birth identity prefix; text stays original."),
					"attachments": zod.z.union([zod.z.undefined(), zod.z.array(zod.z.union([zod.z.object({
						"type": zod.z.literal("file"),
						"attachment": zod.z.object({
							"attachmentId": zod.z.string().describe("Opaque content-addressed storage identifier; never a filesystem path or bearer URL."),
							"name": zod.z.string().describe("Sanitized display filename, also the stored object's leaf name."),
							"bytes": zod.z.number().describe("Exact byte length.")
						}),
						"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
					}), zod.z.object({
						"type": zod.z.literal("image"),
						"attachment": zod.z.object({
							"attachmentId": zod.z.string().describe("Opaque storage identifier; never a filesystem path or bearer URL."),
							"mediaType": zod.z.union([
								zod.z.literal("image/png"),
								zod.z.literal("image/jpeg"),
								zod.z.literal("image/webp"),
								zod.z.literal("image/gif")
							]).describe("Media type verified from the stored bytes."),
							"bytes": zod.z.number().describe("Exact encoded byte length."),
							"width": zod.z.number().describe("Intrinsic encoded width in pixels."),
							"height": zod.z.number().describe("Intrinsic encoded height in pixels."),
							"name": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Optional display name stripped of local path information."),
							"originalDimensions": zod.z.union([zod.z.undefined(), zod.z.object({
								"width": zod.z.number(),
								"height": zod.z.number()
							})]).optional().describe("Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image.")
						}),
						"path": zod.z.union([zod.z.undefined(), zod.z.string()]).optional().describe("Native execution-world read path, when the attachment is locally accessible.")
					})]))]).optional(),
					"actor": zod.z.union([
						zod.z.undefined(),
						zod.z.literal("user"),
						zod.z.literal("coordinator"),
						zod.z.literal("agent")
					]).optional()
				})),
				"artifacts": zod.z.array(zod.z.object({
					"path": zod.z.string(),
					"description": zod.z.union([zod.z.undefined(), zod.z.string()]).optional(),
					"kind": zod.z.union([zod.z.literal("presented"), zod.z.literal("changed")]),
					"seq": zod.z.number(),
					"time": zod.z.number()
				}))
			}))
		});
		let dsh_plugin_project_mode_projectMode_control_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_control_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_control_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_control_parameter_1_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_control_parameter_1_strict$schema = () => dsh_plugin_project_mode_projectMode_control_parameter_1_strict$schema$value ??= zod.z.union([
			zod.z.strictObject({
				"action": zod.z.literal("spawn"),
				"name": zod.z.string(),
				"task": zod.z.string(),
				"task_ref": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
			}),
			zod.z.strictObject({ "action": zod.z.literal("list") }),
			zod.z.strictObject({
				"action": zod.z.literal("send"),
				"worker_id": zod.z.string(),
				"message": zod.z.string(),
				"delivery": zod.z.union([zod.z.literal("steer"), zod.z.literal("queue")]),
				"task_ref": zod.z.union([zod.z.undefined(), zod.z.string()]).optional()
			}),
			zod.z.strictObject({
				"action": zod.z.literal("get"),
				"worker_id": zod.z.string()
			}),
			zod.z.strictObject({
				"action": zod.z.literal("interrupt"),
				"worker_id": zod.z.string()
			}),
			zod.z.strictObject({
				"action": zod.z.literal("delete"),
				"worker_id": zod.z.string()
			}),
			zod.z.strictObject({
				"action": zod.z.literal("history"),
				"worker_id": zod.z.string(),
				"offset": zod.z.number(),
				"limit": zod.z.number()
			})
		]);
		let dsh_plugin_project_mode_projectMode_control_parameter_2_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_control_parameter_2_strict$schema = () => dsh_plugin_project_mode_projectMode_control_parameter_2_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_follow_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_follow_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_follow_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1_strict$schema = () => dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_history_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_history_parameter_1_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_1_strict$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_1_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_history_parameter_2_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_2_strict$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_2_strict$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_history_parameter_3_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_history_parameter_3_strict$schema = () => dsh_plugin_project_mode_projectMode_history_parameter_3_strict$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_mode_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_mode_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_mode_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_1_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_1_strict$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_1_strict$schema$value ??= zod.z.boolean();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_2_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_2_strict$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_2_strict$schema$value ??= zod.z.number();
		let dsh_plugin_project_mode_projectMode_setEnabled_parameter_3_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_setEnabled_parameter_3_strict$schema = () => dsh_plugin_project_mode_projectMode_setEnabled_parameter_3_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_snapshot_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_snapshot_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_snapshot_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_timeline_parameter_0_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_parameter_0_strict$schema = () => dsh_plugin_project_mode_projectMode_timeline_parameter_0_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_timeline_parameter_1_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_parameter_1_strict$schema = () => dsh_plugin_project_mode_projectMode_timeline_parameter_1_strict$schema$value ??= zod.z.string();
		let dsh_plugin_project_mode_projectMode_timeline_parameter_2_strict$schema$value;
		const dsh_plugin_project_mode_projectMode_timeline_parameter_2_strict$schema = () => dsh_plugin_project_mode_projectMode_timeline_parameter_2_strict$schema$value ??= zod.z.number();
		const TYPERT_REMOTE = createTypertRemoteInfo({
			package: "dsh-plugin-project-mode",
			methods: {
				"projectMode/catalog": {
					service: "projectMode",
					invocation: { kind: "direct" },
					parameters: [],
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode#projectMode/catalog:result",
						create: dsh_plugin_project_mode_projectMode_catalog_result$schema,
						jsonSchemaError: "typert tool schema: selected union branches overlap or have no required discriminator"
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1015,
						"column": 9
					}
				},
				"projectMode/control": {
					service: "projectMode",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "sessionId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_control_parameter_0$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_control_parameter_0_strict$schema,
								jsonSchema: { "type": "string" }
							}
						},
						{
							name: "request",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode/shared#ControlWorkersRequest",
								create: dsh_plugin_project_mode_projectMode_control_parameter_1$schema,
								jsonSchema: { "oneOf": [
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "spawn"
											},
											"name": { "type": "string" },
											"task": { "type": "string" },
											"task_ref": { "type": "string" }
										},
										"required": [
											"action",
											"name",
											"task"
										],
										"additionalProperties": true
									},
									{
										"type": "object",
										"properties": { "action": {
											"type": "string",
											"const": "list"
										} },
										"required": ["action"],
										"additionalProperties": true
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "send"
											},
											"worker_id": { "type": "string" },
											"message": { "type": "string" },
											"delivery": {
												"type": "string",
												"enum": ["steer", "queue"]
											},
											"task_ref": { "type": "string" }
										},
										"required": [
											"action",
											"worker_id",
											"message",
											"delivery"
										],
										"additionalProperties": true
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "get"
											},
											"worker_id": { "type": "string" }
										},
										"required": ["action", "worker_id"],
										"additionalProperties": true
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "interrupt"
											},
											"worker_id": { "type": "string" }
										},
										"required": ["action", "worker_id"],
										"additionalProperties": true
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "delete"
											},
											"worker_id": { "type": "string" }
										},
										"required": ["action", "worker_id"],
										"additionalProperties": true
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "history"
											},
											"worker_id": { "type": "string" },
											"offset": { "type": "number" },
											"limit": { "type": "number" }
										},
										"required": [
											"action",
											"worker_id",
											"offset",
											"limit"
										],
										"additionalProperties": true
									}
								] }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode/shared#ControlWorkersRequest",
								create: dsh_plugin_project_mode_projectMode_control_parameter_1_strict$schema,
								jsonSchema: { "oneOf": [
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "spawn"
											},
											"name": { "type": "string" },
											"task": { "type": "string" },
											"task_ref": { "type": "string" }
										},
										"required": [
											"action",
											"name",
											"task"
										],
										"additionalProperties": false
									},
									{
										"type": "object",
										"properties": { "action": {
											"type": "string",
											"const": "list"
										} },
										"required": ["action"],
										"additionalProperties": false
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "send"
											},
											"worker_id": { "type": "string" },
											"message": { "type": "string" },
											"delivery": {
												"type": "string",
												"enum": ["steer", "queue"]
											},
											"task_ref": { "type": "string" }
										},
										"required": [
											"action",
											"worker_id",
											"message",
											"delivery"
										],
										"additionalProperties": false
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "get"
											},
											"worker_id": { "type": "string" }
										},
										"required": ["action", "worker_id"],
										"additionalProperties": false
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "interrupt"
											},
											"worker_id": { "type": "string" }
										},
										"required": ["action", "worker_id"],
										"additionalProperties": false
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "delete"
											},
											"worker_id": { "type": "string" }
										},
										"required": ["action", "worker_id"],
										"additionalProperties": false
									},
									{
										"type": "object",
										"properties": {
											"action": {
												"type": "string",
												"const": "history"
											},
											"worker_id": { "type": "string" },
											"offset": { "type": "number" },
											"limit": { "type": "number" }
										},
										"required": [
											"action",
											"worker_id",
											"offset",
											"limit"
										],
										"additionalProperties": false
									}
								] }
							}
						},
						{
							name: "requestId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/control:requestId",
								create: dsh_plugin_project_mode_projectMode_control_parameter_2$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/control:requestId",
								create: dsh_plugin_project_mode_projectMode_control_parameter_2_strict$schema,
								jsonSchema: { "type": "string" }
							}
						}
					],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#ControlResult",
						create: dsh_plugin_project_mode_projectMode_control_result$schema,
						jsonSchemaError: "typert tool schema: selected union branches overlap or have no required discriminator"
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1031,
						"column": 9
					}
				},
				"projectMode/follow": {
					service: "projectMode",
					mode: "stream",
					invocation: { kind: "direct" },
					parameters: [{
						name: "sessionId",
						source: "json",
						codec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_follow_parameter_0$schema,
							jsonSchema: { "type": "string" }
						},
						strictCodec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_follow_parameter_0_strict$schema,
							jsonSchema: { "type": "string" }
						}
					}],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#ProjectFrame",
						create: dsh_plugin_project_mode_projectMode_follow_result$schema,
						jsonSchemaError: "typert tool schema: selected union branches overlap or have no required discriminator"
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 978,
						"column": 10
					}
				},
				"projectMode/followWorkerParent": {
					service: "projectMode",
					mode: "stream",
					invocation: { kind: "direct" },
					parameters: [{
						name: "sessionId",
						source: "json",
						codec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0$schema,
							jsonSchema: { "type": "string" }
						},
						strictCodec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_0_strict$schema,
							jsonSchema: { "type": "string" }
						}
					}, {
						name: "workerId",
						source: "json",
						codec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1$schema,
							jsonSchema: { "type": "string" }
						},
						strictCodec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_followWorkerParent_parameter_1_strict$schema,
							jsonSchema: { "type": "string" }
						}
					}],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#WorkerParentReady",
						create: dsh_plugin_project_mode_projectMode_followWorkerParent_result$schema,
						jsonSchema: {
							"type": "object",
							"properties": {
								"workerId": { "type": "string" },
								"parentSessionId": { "type": "string" }
							},
							"required": ["workerId", "parentSessionId"],
							"additionalProperties": true
						}
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1005,
						"column": 10
					}
				},
				"projectMode/history": {
					service: "projectMode",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "sessionId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_history_parameter_0$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_history_parameter_0_strict$schema,
								jsonSchema: { "type": "string" }
							}
						},
						{
							name: "workerId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_history_parameter_1$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_history_parameter_1_strict$schema,
								jsonSchema: { "type": "string" }
							}
						},
						{
							name: "offset",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/history:offset",
								create: dsh_plugin_project_mode_projectMode_history_parameter_2$schema,
								jsonSchema: { "type": "number" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/history:offset",
								create: dsh_plugin_project_mode_projectMode_history_parameter_2_strict$schema,
								jsonSchema: { "type": "number" }
							}
						},
						{
							name: "limit",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/history:limit",
								create: dsh_plugin_project_mode_projectMode_history_parameter_3$schema,
								jsonSchema: { "type": "number" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/history:limit",
								create: dsh_plugin_project_mode_projectMode_history_parameter_3_strict$schema,
								jsonSchema: { "type": "number" }
							}
						}
					],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#WorkerHistoryPage",
						create: dsh_plugin_project_mode_projectMode_history_result$schema,
						jsonSchema: {
							"type": "object",
							"properties": {
								"workerId": { "type": "string" },
								"status": { "oneOf": [{
									"type": "null",
									"const": null
								}, {
									"type": "string",
									"enum": ["busy", "idle"]
								}] },
								"offset": { "type": "number" },
								"limit": { "type": "number" },
								"total": { "type": "number" },
								"messages": {
									"type": "array",
									"items": {
										"type": "object",
										"properties": {
											"index": {
												"type": "number",
												"description": "Zero-based position from newest in this observed dialogue."
											},
											"id": { "type": "string" },
											"seq": { "type": "number" },
											"turn": { "type": "number" },
											"role": {
												"type": "string",
												"enum": ["user", "assistant"]
											},
											"text": { "type": "string" },
											"attachments": {
												"type": "array",
												"items": { "oneOf": [{
													"type": "object",
													"properties": {
														"type": {
															"type": "string",
															"const": "file"
														},
														"attachment": {
															"type": "object",
															"properties": {
																"attachmentId": {
																	"type": "string",
																	"description": "Opaque content-addressed storage identifier; never a filesystem path or bearer URL."
																},
																"name": {
																	"type": "string",
																	"description": "Sanitized display filename, also the stored object's leaf name."
																},
																"bytes": {
																	"type": "number",
																	"description": "Exact byte length."
																}
															},
															"required": [
																"attachmentId",
																"name",
																"bytes"
															],
															"additionalProperties": true
														},
														"path": {
															"type": "string",
															"description": "Native execution-world read path, when the attachment is locally accessible."
														}
													},
													"required": ["type", "attachment"],
													"additionalProperties": true
												}, {
													"type": "object",
													"properties": {
														"type": {
															"type": "string",
															"const": "image"
														},
														"attachment": {
															"type": "object",
															"properties": {
																"attachmentId": {
																	"type": "string",
																	"description": "Opaque storage identifier; never a filesystem path or bearer URL."
																},
																"mediaType": {
																	"type": "string",
																	"enum": [
																		"image/png",
																		"image/jpeg",
																		"image/webp",
																		"image/gif"
																	],
																	"description": "Media type verified from the stored bytes."
																},
																"bytes": {
																	"type": "number",
																	"description": "Exact encoded byte length."
																},
																"width": {
																	"type": "number",
																	"description": "Intrinsic encoded width in pixels."
																},
																"height": {
																	"type": "number",
																	"description": "Intrinsic encoded height in pixels."
																},
																"name": {
																	"type": "string",
																	"description": "Optional display name stripped of local path information."
																},
																"originalDimensions": {
																	"type": "object",
																	"properties": {
																		"width": { "type": "number" },
																		"height": { "type": "number" }
																	},
																	"required": ["width", "height"],
																	"additionalProperties": true,
																	"description": "Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image."
																}
															},
															"required": [
																"attachmentId",
																"mediaType",
																"bytes",
																"width",
																"height"
															],
															"additionalProperties": true
														},
														"path": {
															"type": "string",
															"description": "Native execution-world read path, when the attachment is locally accessible."
														}
													},
													"required": ["type", "attachment"],
													"additionalProperties": true
												}] }
											}
										},
										"required": [
											"index",
											"id",
											"seq",
											"turn",
											"role",
											"text"
										],
										"additionalProperties": true
									}
								},
								"observedThroughSeq": { "type": "number" }
							},
							"required": [
								"workerId",
								"status",
								"offset",
								"limit",
								"total",
								"messages",
								"observedThroughSeq"
							],
							"additionalProperties": true
						}
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1043,
						"column": 9
					}
				},
				"projectMode/mode": {
					service: "projectMode",
					invocation: { kind: "direct" },
					parameters: [{
						name: "sessionId",
						source: "json",
						codec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_mode_parameter_0$schema,
							jsonSchema: { "type": "string" }
						},
						strictCodec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_mode_parameter_0_strict$schema,
							jsonSchema: { "type": "string" }
						}
					}],
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#SessionModeView",
						create: dsh_plugin_project_mode_projectMode_mode_result$schema,
						jsonSchemaError: "typert tool schema: selected union branches overlap or have no required discriminator"
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1097,
						"column": 3
					}
				},
				"projectMode/setEnabled": {
					service: "projectMode",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "sessionId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_0$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_0_strict$schema,
								jsonSchema: { "type": "string" }
							}
						},
						{
							name: "enabled",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/setEnabled:enabled",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_1$schema,
								jsonSchema: { "type": "boolean" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/setEnabled:enabled",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_1_strict$schema,
								jsonSchema: { "type": "boolean" }
							}
						},
						{
							name: "expectedRevision",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/setEnabled:expectedRevision",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_2$schema,
								jsonSchema: { "type": "number" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/setEnabled:expectedRevision",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_2_strict$schema,
								jsonSchema: { "type": "number" }
							}
						},
						{
							name: "requestId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/setEnabled:requestId",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_3$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/setEnabled:requestId",
								create: dsh_plugin_project_mode_projectMode_setEnabled_parameter_3_strict$schema,
								jsonSchema: { "type": "string" }
							}
						}
					],
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#SessionModeView",
						create: dsh_plugin_project_mode_projectMode_setEnabled_result$schema,
						jsonSchemaError: "typert tool schema: selected union branches overlap or have no required discriminator"
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1102,
						"column": 9
					}
				},
				"projectMode/snapshot": {
					service: "projectMode",
					invocation: { kind: "direct" },
					parameters: [{
						name: "sessionId",
						source: "json",
						codec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_snapshot_parameter_0$schema,
							jsonSchema: { "type": "string" }
						},
						strictCodec: {
							mode: "strict",
							typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
							create: dsh_plugin_project_mode_projectMode_snapshot_parameter_0_strict$schema,
							jsonSchema: { "type": "string" }
						}
					}],
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode#projectMode/snapshot:result",
						create: dsh_plugin_project_mode_projectMode_snapshot_result$schema,
						jsonSchemaError: "typert tool schema: selected union branches overlap or have no required discriminator"
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 953,
						"column": 9
					}
				},
				"projectMode/timeline": {
					service: "projectMode",
					mode: "stream",
					invocation: { kind: "direct" },
					parameters: [
						{
							name: "sessionId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_timeline_parameter_0$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_timeline_parameter_0_strict$schema,
								jsonSchema: { "type": "string" }
							}
						},
						{
							name: "workerId",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_timeline_parameter_1$schema,
								jsonSchema: { "type": "string" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
								create: dsh_plugin_project_mode_projectMode_timeline_parameter_1_strict$schema,
								jsonSchema: { "type": "string" }
							}
						},
						{
							name: "limit",
							source: "json",
							codec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/timeline:limit",
								create: dsh_plugin_project_mode_projectMode_timeline_parameter_2$schema,
								jsonSchema: { "type": "number" }
							},
							strictCodec: {
								mode: "strict",
								typeSymbol: "dsh-plugin-project-mode#projectMode/timeline:limit",
								create: dsh_plugin_project_mode_projectMode_timeline_parameter_2_strict$schema,
								jsonSchema: { "type": "number" }
							}
						}
					],
					cancellation: { parameter: "signal" },
					result: {
						mode: "strict",
						typeSymbol: "dsh-plugin-project-mode/shared#WorkerTimelinePage",
						create: dsh_plugin_project_mode_projectMode_timeline_result$schema,
						jsonSchema: {
							"type": "object",
							"properties": {
								"workerId": { "type": "string" },
								"cwd": { "type": "string" },
								"status": { "oneOf": [{
									"type": "null",
									"const": null
								}, {
									"type": "string",
									"enum": ["busy", "idle"]
								}] },
								"total": { "type": "number" },
								"hasMore": { "type": "boolean" },
								"observedThroughSeq": { "type": "number" },
								"turns": {
									"type": "array",
									"items": {
										"type": "object",
										"properties": {
											"turn": { "type": "number" },
											"startedAt": { "type": "number" },
											"finishedAt": { "type": "number" },
											"outcome": { "oneOf": [{
												"type": "null",
												"const": null
											}, { "type": "string" }] },
											"inputs": {
												"type": "array",
												"items": {
													"type": "object",
													"properties": {
														"id": { "type": "string" },
														"seq": { "type": "number" },
														"time": { "type": "number" },
														"text": { "type": "string" },
														"notice": {
															"type": "string",
															"enum": ["backgroundResult", "workerResult"],
															"description": "A synthetic continuation label. Internal results stay in the native session."
														},
														"displayText": {
															"type": "string",
															"description": "UI-only body without an exactly verified MoA transport/birth identity prefix; text stays original."
														},
														"attachments": {
															"type": "array",
															"items": { "oneOf": [{
																"type": "object",
																"properties": {
																	"type": {
																		"type": "string",
																		"const": "file"
																	},
																	"attachment": {
																		"type": "object",
																		"properties": {
																			"attachmentId": {
																				"type": "string",
																				"description": "Opaque content-addressed storage identifier; never a filesystem path or bearer URL."
																			},
																			"name": {
																				"type": "string",
																				"description": "Sanitized display filename, also the stored object's leaf name."
																			},
																			"bytes": {
																				"type": "number",
																				"description": "Exact byte length."
																			}
																		},
																		"required": [
																			"attachmentId",
																			"name",
																			"bytes"
																		],
																		"additionalProperties": true
																	},
																	"path": {
																		"type": "string",
																		"description": "Native execution-world read path, when the attachment is locally accessible."
																	}
																},
																"required": ["type", "attachment"],
																"additionalProperties": true
															}, {
																"type": "object",
																"properties": {
																	"type": {
																		"type": "string",
																		"const": "image"
																	},
																	"attachment": {
																		"type": "object",
																		"properties": {
																			"attachmentId": {
																				"type": "string",
																				"description": "Opaque storage identifier; never a filesystem path or bearer URL."
																			},
																			"mediaType": {
																				"type": "string",
																				"enum": [
																					"image/png",
																					"image/jpeg",
																					"image/webp",
																					"image/gif"
																				],
																				"description": "Media type verified from the stored bytes."
																			},
																			"bytes": {
																				"type": "number",
																				"description": "Exact encoded byte length."
																			},
																			"width": {
																				"type": "number",
																				"description": "Intrinsic encoded width in pixels."
																			},
																			"height": {
																				"type": "number",
																				"description": "Intrinsic encoded height in pixels."
																			},
																			"name": {
																				"type": "string",
																				"description": "Optional display name stripped of local path information."
																			},
																			"originalDimensions": {
																				"type": "object",
																				"properties": {
																					"width": { "type": "number" },
																					"height": { "type": "number" }
																				},
																				"required": ["width", "height"],
																				"additionalProperties": true,
																				"description": "Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image."
																			}
																		},
																		"required": [
																			"attachmentId",
																			"mediaType",
																			"bytes",
																			"width",
																			"height"
																		],
																		"additionalProperties": true
																	},
																	"path": {
																		"type": "string",
																		"description": "Native execution-world read path, when the attachment is locally accessible."
																	}
																},
																"required": ["type", "attachment"],
																"additionalProperties": true
															}] }
														},
														"actor": {
															"type": "string",
															"enum": [
																"user",
																"coordinator",
																"agent"
															]
														}
													},
													"required": [
														"id",
														"seq",
														"time",
														"text"
													],
													"additionalProperties": true
												}
											},
											"outputs": {
												"type": "array",
												"items": {
													"type": "object",
													"properties": {
														"id": { "type": "string" },
														"seq": { "type": "number" },
														"time": { "type": "number" },
														"text": { "type": "string" },
														"notice": {
															"type": "string",
															"enum": ["backgroundResult", "workerResult"],
															"description": "A synthetic continuation label. Internal results stay in the native session."
														},
														"displayText": {
															"type": "string",
															"description": "UI-only body without an exactly verified MoA transport/birth identity prefix; text stays original."
														},
														"attachments": {
															"type": "array",
															"items": { "oneOf": [{
																"type": "object",
																"properties": {
																	"type": {
																		"type": "string",
																		"const": "file"
																	},
																	"attachment": {
																		"type": "object",
																		"properties": {
																			"attachmentId": {
																				"type": "string",
																				"description": "Opaque content-addressed storage identifier; never a filesystem path or bearer URL."
																			},
																			"name": {
																				"type": "string",
																				"description": "Sanitized display filename, also the stored object's leaf name."
																			},
																			"bytes": {
																				"type": "number",
																				"description": "Exact byte length."
																			}
																		},
																		"required": [
																			"attachmentId",
																			"name",
																			"bytes"
																		],
																		"additionalProperties": true
																	},
																	"path": {
																		"type": "string",
																		"description": "Native execution-world read path, when the attachment is locally accessible."
																	}
																},
																"required": ["type", "attachment"],
																"additionalProperties": true
															}, {
																"type": "object",
																"properties": {
																	"type": {
																		"type": "string",
																		"const": "image"
																	},
																	"attachment": {
																		"type": "object",
																		"properties": {
																			"attachmentId": {
																				"type": "string",
																				"description": "Opaque storage identifier; never a filesystem path or bearer URL."
																			},
																			"mediaType": {
																				"type": "string",
																				"enum": [
																					"image/png",
																					"image/jpeg",
																					"image/webp",
																					"image/gif"
																				],
																				"description": "Media type verified from the stored bytes."
																			},
																			"bytes": {
																				"type": "number",
																				"description": "Exact encoded byte length."
																			},
																			"width": {
																				"type": "number",
																				"description": "Intrinsic encoded width in pixels."
																			},
																			"height": {
																				"type": "number",
																				"description": "Intrinsic encoded height in pixels."
																			},
																			"name": {
																				"type": "string",
																				"description": "Optional display name stripped of local path information."
																			},
																			"originalDimensions": {
																				"type": "object",
																				"properties": {
																					"width": { "type": "number" },
																					"height": { "type": "number" }
																				},
																				"required": ["width", "height"],
																				"additionalProperties": true,
																				"description": "Input dimensions after applying EXIF orientation and before normalization scaling. Present only when normalization reduced the image."
																			}
																		},
																		"required": [
																			"attachmentId",
																			"mediaType",
																			"bytes",
																			"width",
																			"height"
																		],
																		"additionalProperties": true
																	},
																	"path": {
																		"type": "string",
																		"description": "Native execution-world read path, when the attachment is locally accessible."
																	}
																},
																"required": ["type", "attachment"],
																"additionalProperties": true
															}] }
														},
														"actor": {
															"type": "string",
															"enum": [
																"user",
																"coordinator",
																"agent"
															]
														}
													},
													"required": [
														"id",
														"seq",
														"time",
														"text"
													],
													"additionalProperties": true
												}
											},
											"artifacts": {
												"type": "array",
												"items": {
													"type": "object",
													"properties": {
														"path": { "type": "string" },
														"description": { "type": "string" },
														"kind": {
															"type": "string",
															"enum": ["presented", "changed"]
														},
														"seq": { "type": "number" },
														"time": { "type": "number" }
													},
													"required": [
														"path",
														"kind",
														"seq",
														"time"
													],
													"additionalProperties": true
												}
											}
										},
										"required": [
											"turn",
											"startedAt",
											"outcome",
											"inputs",
											"outputs",
											"artifacts"
										],
										"additionalProperties": true
									}
								}
							},
							"required": [
								"workerId",
								"status",
								"total",
								"hasMore",
								"observedThroughSeq",
								"turns"
							],
							"additionalProperties": true
						}
					},
					sourceLocation: {
						"file": "packages/project-mode/src/host/index.ts",
						"line": 1066,
						"column": 10
					}
				}
			}
		}, zod.z);
		// src/client/store.ts
		const EMPTY = Object.freeze([]);
		/** Reconcile JSON views without replacing unchanged rows or arrays. */
		function reuse(before, after) {
			if (Object.is(before, after)) return after;
			if (Array.isArray(before) && Array.isArray(after)) {
				const next = after.map((v, i) => reuse(before[i], v));
				return before.length === next.length && next.every((v, i) => v === before[i]) ? before : next;
			}
			if (before && after && typeof before === "object" && typeof after === "object" && !Array.isArray(before) && !Array.isArray(after)) {
				const a = before, b = after, next = {};
				let same = Object.keys(a).length === Object.keys(b).length;
				for (const k of Object.keys(b)) {
					next[k] = reuse(a[k], b[k]);
					same &&= next[k] === a[k];
				}
				return same ? before : next;
			}
			return after;
		}
		/** One derived Project cache shared by every sidebar row and turn capsule. */
		var ProjectStore = class {
			throttle;
			values = /* @__PURE__ */ new Map();
			listeners = /* @__PURE__ */ new Set();
			turns = /* @__PURE__ */ new Map();
			pending = /* @__PURE__ */ new Map();
			timer;
			stopped = false;
			constructor(throttle = 150) {
				this.throttle = throttle;
			}
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			project = (sessionId) => this.values.get(sessionId);
			projects = () => [...this.values.values()];
			accept(value) {
				if (this.stopped) return;
				const id = value.project.coordinatorSessionId, before = this.values.get(id);
				if (before?.streamEpoch === value.streamEpoch && before.revision > value.revision) return;
				this.pending.delete(id);
				const next = reuse(before, value);
				if (next === before) return;
				this.values.set(id, next);
				for (const l of this.listeners) l();
			}
			push(value) {
				const before = this.values.get(value.project.coordinatorSessionId);
				const metadata = (s) => ({
					...s,
					workers: s.workers.map(({ progressText, updatedAt, ...w }) => w)
				});
				if (!before || JSON.stringify(metadata(before)) !== JSON.stringify(metadata(value))) {
					this.pending.delete(value.project.coordinatorSessionId);
					this.accept(value);
					return;
				}
				this.pending.set(value.project.coordinatorSessionId, value);
				if (this.timer === void 0) this.timer = setTimeout(() => {
					this.timer = void 0;
					const values = [...this.pending.values()];
					this.pending.clear();
					for (const v of values) this.accept(v);
				}, this.throttle);
			}
			turn(sessionId, turn, closed, segmentStartSeq) {
				const project = this.values.get(sessionId);
				if (!project) return EMPTY;
				const cacheKey = `${sessionId}:${turn}:${closed}:${segmentStartSeq ?? "legacy"}`, before = this.turns.get(cacheKey);
				const published = closed ? this.turns.get(`${sessionId}:${turn}:false:${segmentStartSeq ?? "legacy"}`) : void 0;
				const list = project.turnMemberships.filter((m) => m.coordinatorTurn === turn && (segmentStartSeq === void 0 || m.segmentStartSeq === segmentStartSeq)).sort((a, b) => a.order - b.order).flatMap((m) => {
					const w = project.workers.find((w) => w.workerId === m.workerId);
					const outcome = project.closedTurnOutcomes.find((o) => o.coordinatorTurn === turn && o.workerId === m.workerId && o.segmentStartSeq === m.segmentStartSeq);
					if (!w || w.lifecycle === "deleted" || outcome?.status === "deleted") return [];
					if (closed && !outcome) {
						const retained = (before ?? published)?.find((c) => c.workerId === m.workerId);
						return retained ? [retained] : [];
					}
					return [{
						key: `${sessionId}:${turn}:${m.segmentStartSeq === void 0 ? "" : `${m.segmentStartSeq}:`}${m.workerId}`,
						workerId: m.workerId,
						name: w?.name ?? m.workerId,
						...w?.role ? { role: w.role } : {},
						...w?.workspaceMode ? { workspaceMode: w.workspaceMode } : {},
						...w?.workspaceBranch ? { workspaceBranch: w.workspaceBranch } : {},
						...w?.effort ? { effort: w.effort } : {},
						...w?.model ? { model: w.model } : {},
						...w?.startedAt !== void 0 ? { startedAt: w.startedAt } : {},
						status: closed && outcome.status !== "continued" ? outcome.status : w.phase,
						text: closed && outcome.status !== "continued" ? outcome.summary : w.progressText,
						queueLength: closed && outcome.status !== "continued" ? null : w.queueLength,
						address: {
							parentSessionId: w?.parentSessionId ?? sessionId,
							childSessionId: m.workerId,
							mode: "continuable"
						}
					}];
				});
				const next = reuse(before, list.length ? list : EMPTY);
				this.turns.set(cacheKey, next);
				return next;
			}
			dispose() {
				this.stopped = true;
				if (this.timer !== void 0) clearTimeout(this.timer);
				this.pending.clear();
				this.listeners.clear();
				this.turns.clear();
				this.values.clear();
			}
		};
		// src/client/runtime.ts
		const INITIAL = { busy: false };
		/** Remote namespace is generated from the actual Host FaceModel. */
		var ProjectClient = class {
			remote;
			store = new ProjectStore();
			frameVersions = /* @__PURE__ */ new Map();
			generation = 0;
			catalogRequest = 0;
			roots = /* @__PURE__ */ new Set();
			feeds = /* @__PURE__ */ new Map();
			modes = /* @__PURE__ */ new Map();
			modeListeners = /* @__PURE__ */ new Set();
			requests = /* @__PURE__ */ new Map();
			stopped = false;
			stoppingWorkers = /* @__PURE__ */ new Set();
			error;
			catalogState = "loading";
			modeVersion = 0;
			connectionVersion = 0;
			constructor(remote) {
				this.remote = remote;
			}
			isStoppingWorker = (workerId) => this.stoppingWorkers.has(workerId);
			async stopWorker(coordinatorSessionId, workerId) {
				if (this.stopped || this.stoppingWorkers.has(workerId)) return false;
				if (typeof this.remote.control !== "function") return false;
				this.stoppingWorkers.add(workerId);
				this.modeVersion++;
				for (const l of this.modeListeners) l();
				const controller = new AbortController();
				try {
					const result = await this.remote.control(coordinatorSessionId, {
						action: "interrupt",
						worker_id: workerId
					}, crypto.randomUUID(), controller.signal);
					if (!result.ok) {
						this.error = result.error.message;
						return false;
					}
					return true;
				} catch (e) {
					this.error = message(e);
					return false;
				} finally {
					this.stoppingWorkers.delete(workerId);
					this.modeVersion++;
					for (const l of this.modeListeners) l();
				}
			}
			followWorkerParent(workerId, signal) {
				const project = this.store.projects().find((project) => project.project.mode === "enabled" && project.workers.some((worker) => worker.workerId === workerId && worker.lifecycle === "active"));
				if (!project) throw new Error("project-mode/not-owned");
				return this.remote.followWorkerParent(project.project.coordinatorSessionId, workerId, signal);
			}
			subscribeModes = (listener) => {
				this.modeListeners.add(listener);
				return () => {
					this.modeListeners.delete(listener);
				};
			};
			mode = (id) => this.modes.get(id) ?? INITIAL;
			setMode(id, state) {
				this.modeVersion++;
				this.modes.set(id, reuse(this.modes.get(id), state));
				for (const l of this.modeListeners) l();
			}
			async refreshMode(id, actionError) {
				if (this.stopped || this.mode(id).busy) return;
				const request = (this.requests.get(id) ?? 0) + 1;
				this.requests.set(id, request);
				if (actionError) this.setMode(id, {
					...this.mode(id),
					busy: true,
					error: actionError
				});
				try {
					const r = await this.remote.mode(id);
					if (this.stopped || this.requests.get(id) !== request) return;
					this.setMode(id, r.ok ? {
						value: r.value,
						busy: false,
						...actionError ? { error: actionError } : {}
					} : {
						...this.mode(id),
						busy: false,
						error: actionError ?? r.error.message
					});
				} catch (e) {
					if (!this.stopped && this.requests.get(id) === request) this.setMode(id, {
						...this.mode(id),
						busy: false,
						error: actionError ?? message(e)
					});
				}
			}
			async toggle(id, enabled) {
				const state = this.mode(id);
				if (state.busy || !state.value?.canToggle) return;
				this.requests.set(id, (this.requests.get(id) ?? 0) + 1);
				this.setMode(id, {
					...state,
					busy: true,
					error: void 0
				});
				try {
					const r = await this.remote.setEnabled(id, enabled, state.value.revision, crypto.randomUUID());
					if (this.stopped) return;
					this.setMode(id, r.ok ? {
						value: r.value,
						busy: false
					} : {
						...state,
						busy: false,
						error: r.error.message
					});
					if (r.ok) {
						await this.loadCatalog();
						await this.refreshMode(id);
					} else await this.refreshMode(id, r.error.message);
				} catch (e) {
					if (!this.stopped) {
						this.setMode(id, {
							...state,
							busy: false,
							error: message(e)
						});
						await this.refreshMode(id, message(e));
					}
				}
			}
			watchRoots(ids) {
				this.roots = new Set(ids);
				this.reconcile();
			}
			reconcile() {
				if (this.stopped) return;
				for (const [id, feed] of this.feeds) if (!this.roots.has(id)) {
					this.stopFeed(feed);
					this.feeds.delete(id);
				}
				for (const id of this.roots) if (!this.feeds.has(id)) this.startFeed(id);
			}
			startFeed(id) {
				const feed = { abort: new AbortController() };
				this.feeds.set(id, feed);
				(async () => {
					try {
						feed.stream = this.remote.follow(id, feed.abort.signal);
						for await (const frame of feed.stream) {
							if (feed.abort.signal.aborted || this.stopped) return;
							this.frameVersions.set(id, (this.frameVersions.get(id) ?? 0) + 1);
							this.store.push(frame.value);
							this.error = void 0;
						}
					} catch (e) {
						if (!feed.abort.signal.aborted && !this.stopped) this.error = message(e);
					} finally {
						feed.stream?.dispose();
						if (!feed.abort.signal.aborted && !this.stopped && this.roots.has(id)) feed.retry = setTimeout(() => {
							this.feeds.delete(id);
							this.startFeed(id);
						}, 1e3);
					}
				})();
			}
			async loadCatalog() {
				const generation = this.generation, request = ++this.catalogRequest, observed = new Map(this.frameVersions);
				const current = () => !this.stopped && generation === this.generation && request === this.catalogRequest;
				try {
					const result = await this.remote.catalog();
					if (!current()) return;
					if (!result.ok) {
						this.error = result.error.message;
						this.catalogState = "error";
						for (const l of this.modeListeners) l();
						return;
					}
					this.catalogState = "ready";
					this.error = void 0;
					for (const s of result.value) {
						const id = s.project.coordinatorSessionId;
						if ((observed.get(id) ?? 0) === (this.frameVersions.get(id) ?? 0)) this.store.accept(s);
					}
					for (const l of this.modeListeners) l();
				} catch (e) {
					if (current()) {
						this.error = message(e);
						this.catalogState = "error";
						for (const l of this.modeListeners) l();
					}
				}
			}
			reconnect() {
				this.connectionVersion++;
				this.generation++;
				for (const f of this.feeds.values()) this.stopFeed(f);
				this.feeds.clear();
				this.reconcile();
				this.loadCatalog();
				for (const id of this.modes.keys()) this.refreshMode(id);
			}
			stopFeed(feed) {
				feed.abort.abort();
				feed.stream?.dispose();
				if (feed.retry !== void 0) clearTimeout(feed.retry);
			}
			dispose() {
				this.stopped = true;
				for (const f of this.feeds.values()) this.stopFeed(f);
				this.feeds.clear();
				this.store.dispose();
				this.modeListeners.clear();
			}
		};
		function message(error) {
			return error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String(error.message) : String(error);
		}
		// src/client/input-policy.ts
		/** Bind enabled coordinators to the native composer's busy Steer preference. */
		function bindCoordinatorInputPolicy(client, submission, sessions) {
			if (typeof submission?.register !== "function") throw new Error("MoA+ requires the native composer submission compatibility API; apply the approved local DSH compatibility patch before enabling the plugin.");
			const installed = /* @__PURE__ */ new Map();
			const reconcile = () => {
				const candidates = /* @__PURE__ */ new Set([...sessions.getSnapshot().ids, ...client.store.projects().map((p) => p.project.coordinatorSessionId)]);
				const enabled = /* @__PURE__ */ new Set();
				for (const id of candidates) {
					const project = client.store.project(id)?.project, mode = client.mode(id).value;
					if (mode && (!project || mode.revision >= project.revision) ? mode.role === "coordinator" && mode.enabled : project?.mode === "enabled") enabled.add(id);
				}
				for (const [id, restore] of installed) {
					if (enabled.has(id)) continue;
					restore();
					installed.delete(id);
				}
				for (const id of enabled) if (!installed.has(id)) installed.set(id, submission.register(id, "steer"));
			};
			const unsubscribe = [
				client.store.subscribe(reconcile),
				client.subscribeModes(reconcile),
				sessions.subscribe(reconcile)
			];
			reconcile();
			return () => {
				for (const off of unsubscribe) off();
				for (const restore of installed.values()) restore();
				installed.clear();
			};
		}
		// src/shared/orchestration.ts
		const orchestrationPacks = {
			"fan-out": {
				title: "并行攻坚",
				description: "把独立任务同时交给不同助手，合并成一份结果。",
				prompt: `# MoA+ 协作方案：并行攻坚

把可以独立完成的工作一次分派给不同助手并行处理。相互依赖的改动由同一人负责，每个文件只安排一人修改。
汇总各自的结果和证据，检查衔接处。发现缺口时请原负责人补齐，最后交付一份完整结果。`
			},
			"panel-team": {
				title: "多方会审",
				description: "从不同角度评估同一个选择，说明取舍。",
				prompt: `# MoA+ 协作方案：多方会审

先指定一名助手主持会审，再把同一问题和证据交给不同视角的评议者，以主持人的会话 ID 作为 reportTo。
请每位评议者独立给出判断、依据和最强反例。主持人汇总共识与分歧，区分可以查证的事实和需要权衡的偏好。最后说明各选项适合什么情况。`
			},
			"blackboard-team": {
				title: "协同探索",
				description: "沿不同线索探索，彼此分享能改变方向的发现。",
				prompt: `# MoA+ 协作方案：协同探索

先指定一名记录员，再让其他助手从不同线索出发，以记录员的会话 ID 作为 reportTo。
记录员汇总已验证的事实、排除的方向和待查问题，把影响其他路线的发现及时发给相关助手。各助手据此调整路线。最后说明哪些证据支持结论，哪些问题仍待解决。`
			},
			"critique-loop": {
				title: "迭代精修",
				description: "按目标改进同一份作品，必要时请另一位助手复核。",
				prompt: `# MoA+ 协作方案：迭代精修

先明确成果要达到的标准，由同一位作者负责初稿和修改。优先用已有证据和测试判断，仍有疑问时请另一位助手独立复核具体问题。
把有依据的问题交回原作者修改。达到标准或缺少进一步改进的依据时，交付当前版本，说明改动和遗留问题。`
			},
			"auto-orchestration": {
				title: "统筹推进",
				description: "按依赖关系安排先后，根据新证据调整计划。",
				prompt: `# MoA+ 协作方案：统筹推进

从最终目标倒推关键步骤。能直接回答的就直接回答，可以并行的同时分派，有依赖的等前一步给出证据再推进。
让原负责人接着处理相关工作，根据新证据调整后续安排。最后对照最初目标交付结果，说明仍需用户决定的事项。`
			}
		};
		// src/client/orchestration-input.ts
		/** Native @ completions expand to editable text; the native composer still owns sending. */
		function bindOrchestrationInput(client, triggers) {
			const packs = Object.values(orchestrationPacks);
			const names = packs.map((pack) => pack.title);
			const enabled = (id) => {
				const project = client.store.project(id)?.project, mode = client.mode(id).value;
				return mode && (!project || mode.revision >= project.revision) ? mode.role === "coordinator" && mode.enabled : project?.mode === "enabled";
			};
			const expansion = (id, name) => {
				const pack = packs.find((pack) => pack.title === name);
				return enabled(id) && pack ? { text: `${pack.prompt}\n\n` } : void 0;
			};
			return triggers.registerSource({
				trigger: "@",
				name: "MoA+",
				showGroupTitle: false,
				async candidates(session, request) {
					if (!enabled(session.sessionId) || request.quoted || request.drilled) return [];
					const query = request.query.toLowerCase();
					return packs.filter((pack) => pack.title.toLowerCase().includes(query) || pack.description.toLowerCase().includes(query)).map((pack) => ({
						name: pack.title,
						label: pack.title,
						description: pack.description,
						section: "MoA+"
					}));
				},
				onPick: ({ session, candidate }) => expansion(session.sessionId, candidate.name),
				lexicon: (session) => enabled(session.sessionId) ? names : [],
				subscribeLexicon(session, listener) {
					let previous = enabled(session.sessionId);
					const changed = () => {
						const next = enabled(session.sessionId);
						if (next === previous) return;
						previous = next;
						listener();
					};
					const offStore = client.store.subscribe(changed), offModes = client.subscribeModes(changed);
					return () => {
						offStore();
						offModes();
					};
				}
			});
		}
		// src/client/worker-parent.ts
		/** Visible Worker input retains its exact native Session and real parent chain. */
		function bindWorkerParents(client, sessions) {
			const held = /* @__PURE__ */ new Map();
			const resident = /* @__PURE__ */ new Map();
			const releaseResident = (slot) => {
				slot.abort.abort();
				slot.stream?.dispose();
			};
			const reconcile = () => {
				const { byId } = sessions.list.getSnapshot();
				const needed = /* @__PURE__ */ new Set();
				const neededWorkers = /* @__PURE__ */ new Set();
				for (const project of client.store.projects()) {
					if (project.project.mode !== "enabled") continue;
					for (const worker of project.workers) {
						if (worker.lifecycle !== "active" || !Object.entries(byId[worker.workerId]?.retainedBy ?? {}).some(([source, count]) => (source === "mainView" || source === "sidebarChat") && count > 0)) continue;
						needed.add(project.project.coordinatorSessionId);
						neededWorkers.add(worker.workerId);
					}
				}
				for (const [id, lease] of held) {
					if (needed.has(id)) continue;
					held.delete(id);
					lease.reference?.release();
				}
				for (const id of needed) {
					if (held.has(id)) continue;
					const lease = {};
					held.set(id, lease);
					try {
						const reference = sessions.retain(id, { source: "projectModeParent" });
						if (held.get(id) !== lease) reference.release();
						else lease.reference = reference;
						reference.ready.catch((error) => console.error("Project Mode: parent opening failed", error));
					} catch (error) {
						if (held.get(id) === lease) held.delete(id);
						console.error("Project Mode: parent acquisition failed", error);
					}
				}
				for (const [id, slot] of resident) {
					if (neededWorkers.has(id) && slot.version === client.connectionVersion) continue;
					resident.delete(id);
					releaseResident(slot);
				}
				for (const id of neededWorkers) {
					if (resident.has(id)) continue;
					const slot = {
						abort: new AbortController(),
						version: client.connectionVersion
					};
					resident.set(id, slot);
					(async () => {
						try {
							slot.stream = client.followWorkerParent(id, slot.abort.signal);
							for await (const _ready of slot.stream) if (slot.abort.signal.aborted) return;
						} catch (error) {
							if (!slot.abort.signal.aborted) console.error("MoA+: Worker residency failed", error);
						}
					})();
				}
			};
			const unsubscribe = [
				client.store.subscribe(reconcile),
				sessions.list.subscribe(reconcile),
				client.subscribeModes(reconcile)
			];
			reconcile();
			return () => {
				for (const off of unsubscribe) off();
				for (const lease of held.values()) lease.reference?.release();
				held.clear();
				for (const slot of resident.values()) releaseResident(slot);
				resident.clear();
			};
		}
		// src/client/hooks.ts
		/** Stable selected snapshot prevents unrelated token frames from rendering a row. */
		function useSelected(subscribe, select) {
			const ref = (0, react.useRef)();
			const get = () => {
				const value = reuse(ref.current?.value, select());
				ref.current = { value };
				return value;
			};
			return (0, react.useSyncExternalStore)(subscribe, get, get);
		}
		const styleRefs = /* @__PURE__ */ new Map();
		/** Mount a single deduplicated <style> node in document.head per stylesheet id. */
		function useStylesheet(id, css) {
			(0, react.useEffect)(() => {
				if (typeof document === "undefined" || !document.head) return;
				let entry = styleRefs.get(id);
				if (!entry) {
					const el = document.createElement("style");
					el.dataset.moaStyle = id;
					el.textContent = css;
					document.head.appendChild(el);
					entry = {
						count: 0,
						el
					};
					styleRefs.set(id, entry);
				} else if (entry.el.textContent !== css) entry.el.textContent = css;
				entry.count++;
				return () => {
					const current = styleRefs.get(id);
					if (!current) return;
					current.count--;
					if (current.count <= 0) {
						current.el.remove();
						styleRefs.delete(id);
					}
				};
			}, [id, css]);
		}
		function formatElapsed(ms) {
			const totalSec = Math.max(0, Math.floor(ms / 1e3));
			if (totalSec < 60) return `${totalSec}s`;
			const mins = Math.floor(totalSec / 60);
			const secs = totalSec % 60;
			return `${mins}m ${String(secs).padStart(2, "0")}s`;
		}
		/** Live 1-second ticker for active Workers; returns undefined when inactive. */
		function useElapsed(startedAt, active) {
			const [now, setNow] = (0, react.useState)(() => Date.now());
			(0, react.useEffect)(() => {
				if (!active || startedAt === void 0) return;
				setNow(Date.now());
				const timer = window.setInterval(() => setNow(Date.now()), 1e3);
				return () => window.clearInterval(timer);
			}, [active, startedAt]);
			if (!active || startedAt === void 0) return void 0;
			return formatElapsed(now - startedAt);
		}
		// src/client/tree.ts
		function projectForSession(client, id) {
			return client.store.project(id) ?? client.store.projects().find((p) => p.workers.some((w) => w.workerId === id));
		}
		function workerReadOnly(projects, id) {
			for (const p of projects) {
				const worker = p.workers.find((w) => w.workerId === id);
				if (worker && (worker.lifecycle === "deleted" || worker.lifecycle === "deleting" || p.project.mode === "disabled")) return {
					parent: p.project.coordinatorSessionId,
					reason: worker.lifecycle === "deleted" || worker.lifecycle === "deleting" ? "deleted" : "disabled"
				};
			}
		}
		/** Override native input only for established, inactive Project membership. */
		function composerMatch(owner, client) {
			const address = owner.session?.subagent?.address;
			if (!address || address.mode !== "continuable" || !owner.sessionId) return null;
			const id = owner.sessionId, parent = address.parentSessionId, projects = client.store.projects();
			const readonly = workerReadOnly(projects, id);
			if (readonly) return {
				id,
				...readonly
			};
			if (projects.some((p) => p.workers.some((w) => w.workerId === id))) return null;
			const mode = client.mode(id).value;
			const project = client.store.project(parent);
			if (mode?.role === "worker" && mode.coordinatorSessionId === parent && project) return {
				id,
				parent,
				reason: project.project.mode === "disabled" ? "disabled" : "deleted"
			};
			return null;
		}
		// src/shared/worker-membership.ts
		/** Public membership excludes removed Workers and creation-only placeholders. */
		function isVisibleWorker(worker) {
			return worker.lifecycle !== "deleted" && worker.lifecycle !== "provision-failed";
		}
		// ../../node_modules/@deepseek-ai/dsh-util-workspace-path/lib/index.js
		/**
		* The `dsh-resource://file/…` address grammar: how a file is named across the
		* Sidebar and the resource model, built and parsed without touching a
		* filesystem.
		* @module
		*/
		/** The scheme and type every file address opens with. */
		const FILE_ADDRESS_PREFIX = "dsh-resource://file/";
		/** Component-encode one id or path segment, keeping `:` literal for drive letters. */
		function encodeSegment(segment) {
			return encodeURIComponent(segment).replace(/%3A/gi, ":");
		}
		/** Encode a `/`-separated path segment by segment. */
		function encodePath(path) {
			return path.split("/").map(encodeSegment).join("/");
		}
		/**
		* Build the address of a file read through one Session.
		* @param sessionId - the Session whose Host workspace resolves the path.
		* @param path - absolute or workspace-relative path; backslashes are normalized to `/`, and leading `./` prefixes are dropped.
		* @returns the `dsh-resource://file/session/<sessionId>/<path>` address.
		*/
		function sessionFileAddress(sessionId, path) {
			const normalized = path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
			return `${FILE_ADDRESS_PREFIX}session/${encodeSegment(sessionId)}/${encodePath(normalized)}`;
		}
		/**
		* Browser-safe Workspace path and display helpers.
		* @module @deepseek-ai/dsh-util-workspace-path
		*/
		/** Whether a path uses a Windows drive or UNC prefix. */
		function isWindowsStylePath(value) {
			return /^[A-Za-z]:[/\\]/.test(value) || value.startsWith("\\\\");
		}
		/**
		* Whether a path is absolute in either spelling the Host accepts: POSIX (`/a/b`) or Windows drive or UNC.
		* @param path - the path to classify.
		* @returns `true` for an absolute path; `false` for a Workspace-relative one.
		*/
		function isAbsoluteWorkspacePath(path) {
			return path.startsWith("/") || isWindowsStylePath(path);
		}
		/**
		* The address for a path as a caller holds it: a relative path, or an absolute
		* path inside the Session's workspace, becomes a `session`-scoped address; an
		* absolute path outside it, or one whose workspace root is unknown, keeps its
		* absolute path in that Session's address.
		* @param sessionId - the Session the path is read in.
		* @param cwd - that Session's workspace root, when known.
		* @param path - absolute or workspace-relative path, in either separator spelling.
		* @returns the `dsh-resource://file/…` address.
		*/
		function fileAddressFor(sessionId, cwd, path) {
			const normalized = path.replace(/\\/g, "/");
			if (!isAbsoluteWorkspacePath(normalized)) return sessionFileAddress(sessionId, normalized);
			const root = cwd === void 0 ? "" : cwd.replace(/\\/g, "/").replace(/\/+$/, "");
			if (root !== "" && normalized === root) return sessionFileAddress(sessionId, "");
			if (root !== "" && normalized.startsWith(`${root}/`)) return sessionFileAddress(sessionId, normalized.slice(root.length + 1));
			return sessionFileAddress(sessionId, normalized);
		}
		// src/client/styles.ts
		/** Only Project-owned controls; native sidebar rows keep all native styling. */
		const styles = `
.pm-toggle,.pm-capsules,.pm-readonly{color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}
.pm-capsule,.pm-readonly button,.pm-parent{font:inherit;color:inherit;border:0;background:transparent;border-radius:6px;padding:5px 7px;cursor:pointer}
.pm-capsule:hover,.pm-readonly button:hover,.pm-parent:hover{background:var(--dsw-alias-interactive-bg-hover)}
.pm-capsule:focus-visible,.pm-mode-button:focus-visible,.pm-parent:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.pm-toggle [role=alert],.pm-toggle [role=status]{font-size:11px;margin-left:6px}
.pm-mode-button{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary);padding:5px 4px;cursor:pointer}
.pm-mode-button[aria-pressed=true],.pm-fixed{color:#526b00}
body[data-ds-dark-theme] .pm-mode-button[aria-pressed=true],body[data-ds-dark-theme] .pm-fixed{color:#cbff45}
.pm-mode-button:disabled{cursor:default;opacity:.65}
.pm-wordmark{display:inline-block;width:44px;height:14px;flex:none;vertical-align:middle}
.pm-wordmark-plus{fill:#76a700}
body[data-ds-dark-theme] .pm-wordmark-plus{fill:#cbff45}
.pm-mode-button[aria-pressed=false] .pm-wordmark-plus{fill:currentColor;opacity:.65}
.pm-parent{padding:0}
[data-slot="conversation.composer.bar"]:has(.pm-parent) [data-slot="conversation.input.permission"]{display:none!important}
.pm-fixed{display:inline-flex;align-items:center;padding:5px 4px}
.pm-capsules{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:8px 0}
.pm-capsules>li{display:inline-flex;min-width:0;max-width:100%}
.pm-capsule{box-sizing:border-box;display:inline-flex;width:auto;min-width:0;max-width:min(100%,260px);height:28px;gap:6px;align-items:center;text-align:left;border:1px solid var(--dsw-alias-border-l4);border-radius:999px;padding:4px 10px 4px 7px;font-size:12px;line-height:18px}
.pm-capsule-icon{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none}
.pm-capsule-running{flex:none;display:block}
.pm-capsule strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.pm-worker-icon{display:block;flex:0 0 auto;width:24px;height:24px}
.pm-capsule .pm-worker-icon{width:16px;height:16px}
.pm-agent-message{box-sizing:border-box;width:100%;max-width:100%;min-width:0;margin:10px 0;border:1px solid var(--dsw-alias-border-l4);border-radius:10px;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;overflow-wrap:anywhere}
.pm-agent-message>summary{list-style:none;cursor:pointer;padding:10px 12px;border-radius:10px}.pm-agent-message>summary::-webkit-details-marker{display:none}.pm-agent-message>summary:hover{background:var(--dsw-alias-interactive-bg-hover)}.pm-agent-message>summary:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.pm-agent-message[data-settled]>summary{padding:8px 12px}
.pm-user-update{margin:6px 0;color:var(--dsw-alias-label-primary);font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
.pm-update-receipt{padding:0;border:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px}
button.pm-update-receipt{cursor:pointer}button.pm-update-receipt:hover{text-decoration:underline}
.pm-agent-heading{display:flex;align-items:center;gap:7px;min-width:0;font-size:12px;line-height:20px}.pm-agent-heading>.pm-worker-icon{width:16px;height:16px}.pm-agent-sender{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}.pm-agent-kind{flex:none;color:var(--dsw-alias-label-tertiary);font-size:11px}.pm-agent-chevron{width:14px;height:14px;margin-left:auto;flex:none;fill:none;stroke:var(--dsw-alias-label-tertiary);stroke-width:1.5;transition:transform .15s}.pm-agent-message[open]>summary .pm-agent-chevron{transform:rotate(90deg)}
.pm-agent-preview{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:4px 21px 0 23px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.6}
.pm-agent-body{min-width:0;padding:12px;border-top:1px solid var(--dsw-alias-border-l4);font-size:13px;line-height:1.65}.pm-agent-body>*:first-child{margin-top:0}.pm-agent-body>*:last-child{margin-bottom:0}.pm-agent-reasoning{margin:0 0 10px;color:var(--dsw-alias-label-secondary)}.pm-agent-reasoning>summary{cursor:pointer;font-size:12px}.pm-agent-reasoning[open]>summary{margin-bottom:8px}
.pm-agent-empty{color:var(--dsw-alias-label-tertiary)}
.pm-first-guide{
  --pm-guide-accent:#526b00;--pm-guide-bg:#f7f9ef;--pm-guide-edge:#dce4c8;
  position:relative;display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;
  width:max-content;max-width:calc(100% - 32px);box-sizing:border-box;
  margin:4px 16px 12px;padding:8px 10px 8px 13px;border:1px solid var(--pm-guide-edge);
  border-radius:13px;background:var(--pm-guide-bg);color:var(--dsw-alias-label-primary);
  font:inherit;font-size:13px;line-height:20px;animation:pm-guide-in .24s ease-out both
}
body[data-ds-dark-theme] .pm-first-guide{--pm-guide-accent:#cbff45;--pm-guide-bg:#23291b;--pm-guide-edge:#47562f}
.pm-guide-line{position:relative;min-width:0;overflow-wrap:anywhere}
.pm-guide-readable{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.pm-guide-measure{visibility:hidden}
.pm-guide-typed{position:absolute;inset:0}
.pm-guide-caret{display:inline-block;width:1px;height:1em;vertical-align:-2px;margin-inline-start:1px;background:var(--pm-guide-accent)}
.pm-guide-actions{display:flex;align-items:center;gap:3px}
.pm-guide-by-toggle{position:fixed;z-index:100;margin:0;max-width:min(300px,calc(100vw - 24px));flex-wrap:nowrap;padding:6px 6px 6px 12px;gap:6px}
.pm-guide-description{min-width:0;position:relative}
.pm-guide-description>.pm-guide-line{display:block}
.pm-guide-by-toggle>button{flex:none}
.pm-mode-button[aria-describedby]:enabled{
  outline:1px solid #526b00;outline-offset:3px
}
body[data-ds-dark-theme] .pm-mode-button[aria-describedby]:enabled{outline-color:#cbff45}
@keyframes pm-guide-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.pm-first-guide{animation:none}}
`;
		// src/client/worker-icon.tsx
		const colors = [
			"#639fe8",
			"#76cdb0",
			"#b39aeb",
			"#e6ae6d",
			"#e597b8",
			"#70c4d5",
			"#c1c66e",
			"#e79585"
		];
		/** A worker's visual identity depends only on its immutable native Session ID. */
		const WorkerIcon = react.memo(function WorkerIcon({ workerId }) {
			let hash = 2166136261;
			for (let i = 0; i < workerId.length; i++) hash = Math.imul(hash ^ workerId.charCodeAt(i), 16777619) >>> 0;
			const shape = hash % 8;
			let motif;
			switch (shape) {
				case 0:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
						0,
						90,
						180,
						270
					].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "6.8",
						r: "5",
						transform: `rotate(${a} 12 12)`,
						opacity: ".7"
					}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "3.1",
						opacity: ".95"
					})] });
					break;
				case 1:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("g", {
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "1.25",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
							cx: "12",
							cy: "12",
							r: "10"
						}), [
							0,
							60,
							120,
							180,
							240,
							300
						].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ellipse", {
							cx: "12",
							cy: "8",
							rx: "3.5",
							ry: "5.5",
							transform: `rotate(${a} 12 12)`
						}, a))]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "3.3",
						opacity: ".7"
					})] });
					break;
				case 2:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
						0,
						72,
						144,
						216,
						288
					].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ellipse", {
						cx: "12",
						cy: "7.1",
						rx: "3.8",
						ry: "5.8",
						transform: `rotate(${a} 12 12)`,
						opacity: ".72"
					}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "2.4",
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "1.6"
					})] });
					break;
				case 3:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
						0,
						60,
						120
					].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ellipse", {
						cx: "12",
						cy: "12",
						rx: "10",
						ry: "4.6",
						transform: `rotate(${a} 12 12)`,
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "1.5"
					}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "3.2"
					})] });
					break;
				case 4:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
						0,
						90,
						180,
						270
					].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M12 1.5 17 7 12 12.5 7 7Z",
						transform: `rotate(${a} 12 12)`,
						opacity: ".75"
					}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "2.5"
					})] });
					break;
				case 5:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
						0,
						45,
						90,
						135,
						180,
						225,
						270,
						315
					].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M12 1.5 14.8 7.7 12 10 9.2 7.7Z",
						transform: `rotate(${a} 12 12)`,
						opacity: ".8"
					}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "4",
						fill: "none",
						stroke: "currentColor",
						strokeWidth: "1.4"
					})] });
					break;
				case 6:
					motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
						0,
						60,
						120,
						180,
						240,
						300
					].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "5",
						r: "3.4",
						transform: `rotate(${a} 12 12)`,
						opacity: ".75"
					}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12",
						cy: "12",
						r: "3.4"
					})] });
					break;
				default: motif = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [[
					0,
					120,
					240
				].map((a) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M12 12C1 13 2 3 9 2c5-.7 8 4 3 10Z",
					transform: `rotate(${a} 12 12)`,
					opacity: ".78"
				}, a)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					cx: "12",
					cy: "12",
					r: "2.4"
				})] });
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				className: "pm-worker-icon",
				viewBox: "0 0 24 24",
				width: "24",
				height: "24",
				fill: "currentColor",
				style: { color: colors[(hash >>> 8) % colors.length] },
				"aria-hidden": "true",
				focusable: "false",
				children: motif
			});
		});
		// src/client/components.tsx
		const ROLE_KEYS = {
			Reader: "role.Reader",
			Editor: "role.Editor",
			Investigator: "role.Investigator",
			Executor: "role.Executor",
			Critic: "role.Critic",
			Researcher: "role.Researcher",
			Explorer: "role.Explorer",
			Planner: "role.Planner",
			"Deep Research": "role.Deep Research",
			"General-purpose": "role.General-purpose"
		};
		function roleLabel(t, role) {
			if (!role) return void 0;
			const key = ROLE_KEYS[role];
			return key ? t(key) : role;
		}
		/** Crisp vector MoA+ wordmark with zero DOM textContent. */
		function MoaWordmark() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				className: "pm-wordmark",
				viewBox: "0 0 46 14",
				"aria-hidden": "true",
				focusable: "false",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M1.5 12V2h2.2l3.1 5.4L9.9 2h2.2v10h-2V5.3L7.4 10H6.2L3.5 5.3V12z",
						fill: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M18 4.4c2.3 0 3.9 1.6 3.9 3.9s-1.6 3.9-3.9 3.9-3.9-1.6-3.9-3.9 1.6-3.9 3.9-3.9m0 1.8c-1.1 0-1.9.9-1.9 2.1s.8 2.1 1.9 2.1 1.9-.9 1.9-2.1-.8-2.1-1.9-2.1",
						fill: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M27.3 2h2.2l3.6 10h-2.1l-.7-2.2h-3.8L25.8 12h-2.1zm1.1 2.5L27 8.1h2.8z",
						fill: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						className: "pm-wordmark-plus",
						d: "M38.6 3.2h1.9v2.9h2.9V8h-2.9v2.9h-1.9V8h-2.9V6.1h2.9z"
					})
				]
			});
		}
		function WorkerCapsuleItem({ c, open, t }) {
			const status = t(c.status), role = roleLabel(t, c.role), workspace = c.workspaceMode ? t(`workspace.${c.workspaceMode}`) : void 0, effort = c.effort ? t(`effort.${c.effort}`) : void 0, progress = c.text ? (0, _deepseek_ai_dsh_client_ui_primitives.extractMarkdownPlainText)(c.text).replace(/\|+/g, " ").replace(/\s+/g, " ").trim() : void 0, running = c.status === "working" || c.status === "starting" || c.status === "stopping";
			const metaLine = [
				role,
				workspace,
				c.workspaceBranch,
				effort,
				c.model
			].filter(Boolean).join(" · ");
			const tooltip = [...new Set([
				c.name,
				metaLine,
				status,
				progress,
				c.queueLength ? t("queued", { count: c.queueLength }) : void 0
			].filter(Boolean))].join("\n");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "pm-capsule",
				onClick: () => open(c.address),
				"aria-label": t("openWorker", { name: c.name }),
				title: tooltip,
				children: [
					running && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
						state: "ongoing",
						size: 14,
						className: "pm-capsule-running"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "pm-capsule-icon",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkerIcon, { workerId: c.workerId })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: c.name })
				]
			}) });
		}
		function WorkerCapsuleList({ client, sessionId, turn, closed, segmentStartSeq, open, t }) {
			useStylesheet("moa-core", styles);
			const capsules = useSelected(client.store.subscribe, () => client.store.turn(sessionId, turn, closed, segmentStartSeq));
			if (!capsules.length) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
				className: "pm-capsules",
				"aria-label": t("workers"),
				children: capsules.map((c) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkerCapsuleItem, {
					c,
					open,
					t
				}, c.key))
			});
		}
		function ProjectToggle({ client, sessionId, running, buttonRef, guideDescriptionId, open, t }) {
			useStylesheet("moa-core", styles);
			const state = useSelected(client.subscribeModes, () => client.mode(sessionId));
			const projectMode = useSelected(client.store.subscribe, () => {
				const project = client.store.projects().find((p) => p.project.coordinatorSessionId === sessionId || p.workers.some((w) => w.workerId === sessionId))?.project;
				return project ? `${project.mode}:${project.modeLocked}` : void 0;
			});
			(0, react.useEffect)(() => {
				client.refreshMode(sessionId);
			}, [
				client,
				sessionId,
				running,
				projectMode
			]);
			if (state.value?.role === "worker") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: "pm-toggle pm-parent",
				onClick: () => state.value?.coordinatorSessionId && open(state.value.coordinatorSessionId),
				children: t("parent")
			});
			const reason = state.value?.toggleBlockedReason;
			if (state.value?.enabled && (state.value.modeLocked || running || projectMode === "enabled:true")) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: "pm-toggle pm-fixed",
				role: "img",
				"aria-label": t("project"),
				title: t("blocked.session-mode-locked"),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MoaWordmark, {})
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "pm-toggle",
				"aria-busy": state.busy,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					ref: buttonRef,
					className: "pm-mode-button",
					"aria-label": t("project"),
					"aria-describedby": guideDescriptionId,
					"aria-pressed": state.value?.enabled ?? false,
					title: reason ? t(`blocked.${reason}`) : state.value?.enabled ? t("toggleEnabledHint") : t("toggleHint"),
					disabled: state.busy || !state.value?.canToggle,
					onClick: () => {
						client.toggle(sessionId, !state.value?.enabled);
					},
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MoaWordmark, {})
				}), state.error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					role: "alert",
					children: t("error", { message: state.error })
				})]
			});
		}
		// src/client/panel-styles.ts
		const panelStyles = `
.pm-workers-panel{display:grid;grid-template-columns:minmax(128px,29%) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);height:100%;min-height:0;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}
.pm-team-bar{grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;max-height:10em;overflow:auto;gap:10px;padding:8px 14px;border-bottom:1px solid var(--dsw-alias-border-primary,#8883);font-size:12px;color:var(--dsw-alias-label-secondary,#999)}
.pm-stop-failure{flex-basis:100%;overflow-wrap:anywhere;color:var(--dsw-alias-state-danger-primary,#c44)}
.pm-team-bar button{border:0;background:transparent;padding:2px 6px;border-radius:5px;font:inherit;font-size:12px;color:var(--dsw-alias-state-danger-primary,#c44);cursor:pointer}
.pm-team-bar button:hover{background:var(--dsw-alias-interactive-bg-hover,#8882)}
.pm-team-bar button:disabled{opacity:.5;cursor:default}
.pm-workers-panel *{box-sizing:border-box}
.pm-workers-panel-empty{display:flex;align-items:center;justify-content:center;padding:24px;text-align:center}.pm-workers-panel-empty p{margin:0;max-width:28ch}
.pm-axis-preview{margin:0;overflow-wrap:anywhere;line-height:1.6}.pm-axis-preview>summary{display:flex;align-items:flex-start;gap:6px;list-style:none;cursor:pointer}.pm-axis-preview>summary::-webkit-details-marker{display:none}.pm-axis-preview>summary:after{content:"⌄";flex:none;font-size:12px;color:var(--dsw-alias-label-secondary,#888)}
.pm-axis-preview>summary>span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.pm-axis-output .pm-axis-preview>summary>span{-webkit-line-clamp:4}.pm-axis-preview[open]>summary{font-size:11px;color:var(--dsw-alias-label-secondary,#888);margin-bottom:10px}.pm-axis-preview[open]>summary:after{content:"⌃"}.pm-axis-preview p:first-child{margin-top:0}.pm-axis-preview p:last-child{margin-bottom:0}
.pm-workers-panel summary:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:3px;border-radius:3px}
.pm-workers-list{padding:12px 7px;border-right:1px solid var(--dsw-alias-border-primary,#8883);overflow:auto;min-width:0}
.pm-workers-list button{display:flex;align-items:center;gap:8px;width:100%;padding:9px 8px;border:0;border-radius:8px;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
.pm-workers-list button:hover,.pm-workers-list button[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-hover,#8882)}
.pm-panel-worker-icon{display:inline-flex;align-items:center;gap:4px;height:16px;flex:none}.pm-panel-worker-icon .pm-panel-running{flex:none;display:block}
.pm-panel-worker-icon>.pm-worker-icon{width:16px;height:16px}
.pm-worker-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pm-worker-copy{min-width:0;flex:1}.pm-worker-phase{font-size:11px;color:var(--dsw-alias-label-secondary,#999);display:block;margin-top:2px}
.pm-worker-axis{overflow:auto;padding:18px 20px;min-width:0}.pm-worker-axis header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}.pm-worker-axis h3{font-size:14px;margin:0;font-weight:600;overflow-wrap:anywhere}.pm-worker-title-group{min-width:0;flex:1}.pm-worker-meta{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}.pm-worker-meta span{font-size:11px;line-height:15px;padding:1px 6px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover,#8882);color:var(--dsw-alias-label-secondary,#999)}.pm-worker-actions{display:flex;align-items:center;gap:10px;flex:none}.pm-worker-stop{color:var(--dsw-alias-state-danger-primary,#c44)!important}.pm-worker-stop:disabled{opacity:.5;cursor:default}
.pm-worker-axis button,.pm-worker-axis a{font:inherit;color:var(--dsw-alias-label-link,#80a9ee);cursor:pointer}.pm-worker-axis button{border:0;background:transparent;padding:3px 0;text-align:left}
.pm-axis-turn{position:relative;border-left:1px solid var(--dsw-alias-border-primary,#8883);padding:0 0 28px 16px;margin-left:3px}.pm-axis-turn:before{content:"";position:absolute;left:-4px;top:5px;width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-label-secondary,#888)}
.pm-axis-turn-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px}.pm-axis-turn-head strong{font-size:13px;font-weight:600}.pm-axis-turn-head time{font-size:10px;color:var(--dsw-alias-label-secondary,#888)}.pm-axis-outcome{margin-left:auto;font-size:10px;color:var(--dsw-alias-label-secondary,#888)}.pm-axis-outcome[data-outcome=failed]{color:var(--dsw-alias-state-danger-primary,#c44)}.pm-axis-section{margin:14px 0 0}.pm-axis-section h4{font-size:11px;font-weight:500;color:var(--dsw-alias-label-secondary,#888);margin:0 0 6px}.pm-axis-section>.pm-axis-empty{margin:0}
.pm-axis-files{list-style:none;padding:0;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px}.pm-axis-files li{min-width:0;max-width:100%}.pm-axis-files button,.pm-axis-files li>span{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:5px 8px;border:1px solid var(--dsw-alias-border-primary,#8883);border-radius:6px;font-size:12px}.pm-axis-files button:hover{background:var(--dsw-alias-interactive-bg-hover,#8882)}.pm-axis-files svg{flex:none}.pm-axis-files span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pm-axis-empty{color:var(--dsw-alias-label-secondary,#999);padding:4px 0;line-height:1.6}.pm-axis-more{margin:4px 0 12px}.pm-axis-error{color:var(--dsw-alias-label-secondary,#999);overflow-wrap:anywhere}
`;
		// src/client/worker-timeline.tsx
		function Timestamp({ time }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("time", {
				dateTime: new Date(time).toISOString(),
				children: new Date(time).toLocaleString(void 0, {
					month: "2-digit",
					day: "2-digit",
					hour: "2-digit",
					minute: "2-digit"
				})
			});
		}
		function MessagePreview({ text, labels, collapseLabel }) {
			const [expanded, setExpanded] = react.useState(false);
			const preview = react.useMemo(() => (0, _deepseek_ai_dsh_client_ui_primitives.extractMarkdownPlainText)(text), [text]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				className: "pm-axis-preview",
				onToggle: (event) => setExpanded(event.currentTarget.open),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: expanded ? collapseLabel : preview }) }), expanded && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MarkdownText, {
					text,
					labels,
					variant: "compact"
				})]
			});
		}
		function MessageBody({ message, labels, open, collapseLabel }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(message.displayText ?? message.text) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MessagePreview, {
				text: message.displayText ?? message.text,
				labels,
				collapseLabel
			}), !!message.attachments?.length && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
				className: "pm-axis-files",
				children: message.attachments.map(({ type, attachment, path }, index) => {
					const name = attachment.name ?? attachment.attachmentId;
					const label = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.FileTypeIcon, {
							path: name,
							size: 16
						}),
						" ",
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: name })
					] });
					return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: path ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						title: path,
						onClick: () => open(path),
						children: label
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						title: attachment.attachmentId,
						children: label
					}) }, `${type}:${attachment.attachmentId}:${index}`);
				})
			})] });
		}
		function TimelineTurn({ turn, t, labels, open }) {
			const outcome = turn.outcome === null ? "working" : turn.outcome === "handoff" ? "continued" : turn.outcome === "completed" ? "completed" : turn.outcome === "aborted" ? "stopped" : "failed";
			const body = (messages) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MessageBody, {
				message: {
					text: messages.map((message) => message.notice ? t(message.notice) : message.displayText ?? message.text).filter(Boolean).join("\n\n"),
					attachments: messages.flatMap((message) => message.attachments ?? [])
				},
				labels,
				collapseLabel: t("collapseText"),
				open
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", {
				className: "pm-axis-turn",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "pm-axis-turn-head",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("timelineTurn", { turn: turn.turn }) }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Timestamp, { time: turn.startedAt }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "pm-axis-outcome",
								"data-outcome": outcome,
								children: t(outcome)
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "pm-axis-section",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("timelineInputs") }), turn.inputs.length ? body(turn.inputs) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "pm-axis-empty",
							children: t("emptyInput")
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "pm-axis-section pm-axis-output",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("timelineOutputs") }), turn.outputs.length ? body(turn.outputs) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "pm-axis-empty",
							children: t(turn.outcome === null ? "awaitingReply" : "emptyReply")
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "pm-axis-section",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("timelineArtifacts") }), turn.artifacts.length ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
							className: "pm-axis-files",
							children: turn.artifacts.map((file) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								title: file.description ? `${file.path}\n${file.description}` : file.path,
								onClick: () => open(file.path),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.FileTypeIcon, {
									path: file.path,
									size: 16
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: file.path.split(/[\\/]/).at(-1) })]
							}) }, file.path))
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "pm-axis-empty",
							children: t("noArtifacts")
						})]
					})
				]
			});
		}
		function WorkersPanel(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SessionWorkersPanel, { ...props }, props.sessionId);
		}
		function SessionWorkersPanel({ client, open, timeline, sessionId, useTabInfo, t }) {
			const project = useSelected(client.store.subscribe, () => projectForSession(client, sessionId));
			const generation = useSelected(client.subscribeModes, () => client.connectionVersion);
			useStylesheet("moa-panel", panelStyles);
			useSelected(client.subscribeModes, () => client.modeVersion);
			const { tab } = useTabInfo();
			const [chosen, choose] = react.useState(sessionId);
			const [failedStops, setFailedStops] = react.useState(() => /* @__PURE__ */ new Map());
			const axisRef = react.useRef(null);
			const workers = (project?.workers ?? []).filter(isVisibleWorker), worker = workers.find((w) => w.workerId === chosen) ?? workers.find((w) => w.workerId === sessionId) ?? workers[0];
			const nativeReady = worker?.lifecycle === "active" && worker.availability === "live";
			const [windowSize, setWindowSize] = react.useState(10), [retry, setRetry] = react.useState(0);
			const [state, setState] = react.useState();
			const labels = react.useMemo(() => ({
				code: {
					copyLabel: t("copy"),
					copiedLabel: t("copied")
				},
				footnotes: t("footnotes")
			}), [t]);
			react.useEffect(() => {
				if (!tab.visible || !project || !worker) return;
				const controller = new AbortController(), signal = AbortSignal.any([controller.signal, tab.signal]);
				const stream = timeline(project.project.coordinatorSessionId, worker.workerId, windowSize, signal);
				(async () => {
					try {
						for await (const page of stream) if (!signal.aborted) setState({
							workerId: worker.workerId,
							page
						});
					} catch (error) {
						if (!signal.aborted) setState({
							workerId: worker.workerId,
							error: error instanceof Error ? error.message : String(error),
							readyWhenFailed: nativeReady
						});
					} finally {
						stream.dispose();
					}
				})();
				return () => {
					controller.abort();
					stream.dispose();
				};
			}, [
				worker?.workerId,
				project?.project.coordinatorSessionId,
				project?.streamEpoch,
				tab.visible,
				tab.signal,
				windowSize,
				retry,
				generation
			]);
			const current = state?.workerId === worker?.workerId ? state : void 0, page = current?.page;
			react.useEffect(() => {
				if (current?.error && current.readyWhenFailed === false && nativeReady) setRetry((value) => value + 1);
			}, [
				worker?.workerId,
				current?.error,
				current?.readyWhenFailed,
				nativeReady
			]);
			const selectedRunning = worker?.phase === "working" || worker?.phase === "starting" || worker?.phase === "stopping";
			const selectedElapsed = useElapsed(worker?.startedAt, Boolean(selectedRunning));
			if (!workers.length) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "pm-workers-panel pm-workers-panel-empty",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "pm-axis-empty",
					children: t("noWorkers")
				})
			});
			const activeWorkers = workers.filter((w) => w.phase === "working" || w.phase === "starting");
			const allStopping = activeWorkers.length > 0 && activeWorkers.every((w) => client.isStoppingWorker(w.workerId));
			async function stop(target) {
				if (!project || client.isStoppingWorker(target.workerId)) return;
				const ok = await client.stopWorker(project.project.coordinatorSessionId, target.workerId);
				setFailedStops((previous) => {
					const next = new Map(previous);
					if (ok) next.delete(target.workerId);
					else next.set(target.workerId, target.startedAt);
					return next;
				});
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "pm-workers-panel",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "pm-team-bar",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: activeWorkers.length > 0 ? t("teamSummaryRunning", {
								running: activeWorkers.length,
								total: workers.length
							}) : t("teamSummaryIdle", { total: workers.length }) }),
							activeWorkers.length >= 2 && project && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: allStopping,
								onClick: () => {
									for (const w of activeWorkers) stop(w);
								},
								children: t("stopAll")
							}),
							activeWorkers.map((w) => failedStops.has(w.workerId) && failedStops.get(w.workerId) === w.startedAt && !client.isStoppingWorker(w.workerId) ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "pm-stop-failure",
								role: "alert",
								children: [
									t("stopFailed", { name: w.name }),
									" ",
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => void stop(w),
										children: t("retry")
									})
								]
							}, w.workerId) : null)
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("nav", {
						className: "pm-workers-list",
						"aria-label": t("workers"),
						children: workers.map((w) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							"aria-pressed": w.workerId === worker?.workerId,
							onClick: () => {
								choose(w.workerId);
								setWindowSize(10);
								if (axisRef.current) axisRef.current.scrollTop = 0;
							},
							title: w.name,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "pm-panel-worker-icon",
								children: [(w.phase === "working" || w.phase === "starting" || w.phase === "stopping") && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
									state: "ongoing",
									size: 14,
									className: "pm-panel-running"
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkerIcon, { workerId: w.workerId })]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "pm-worker-copy",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "pm-worker-name",
									children: w.name
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "pm-worker-phase",
									children: [roleLabel(t, w.role), t(w.phase)].filter(Boolean).join(" · ")
								})]
							})]
						}, w.workerId))
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						ref: axisRef,
						className: "pm-worker-axis",
						"aria-label": t("timeline"),
						children: [
							worker && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "pm-worker-title-group",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: worker.name }), (worker.role || worker.workspaceMode || worker.workspaceBranch || worker.effort || worker.model || selectedElapsed) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "pm-worker-meta",
									children: [
										worker.role && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: roleLabel(t, worker.role) }),
										worker.workspaceMode && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t(`workspace.${worker.workspaceMode}`) }),
										worker.workspaceBranch && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: worker.workspaceBranch }),
										worker.effort && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t(`effort.${worker.effort}`) }),
										worker.model && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: worker.model }),
										selectedElapsed && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: selectedElapsed })
									]
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "pm-worker-actions",
								children: [(worker.phase === "working" || worker.phase === "starting") && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "pm-worker-stop",
									disabled: client.isStoppingWorker(worker.workerId),
									onClick: () => void stop(worker),
									children: t(client.isStoppingWorker(worker.workerId) ? "stoppingAction" : "stopAction")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => open({
										parentSessionId: worker.parentSessionId ?? project.project.coordinatorSessionId,
										childSessionId: worker.workerId,
										mode: "continuable"
									}),
									children: t("openConversation")
								})]
							})] }),
							worker && !page && !current?.error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "pm-axis-empty",
								children: t("loadingTimeline")
							}),
							current?.error && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "pm-axis-error",
								role: "status",
								children: [
									current.error,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("br", {}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setRetry((r) => r + 1),
										children: t("retry")
									})
								]
							}),
							page?.turns.toReversed().map((turn) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TimelineTurn, {
								turn,
								t,
								labels,
								open: (path) => {
									const isSessionReport = path.includes("/.moa/sessions/") || path.includes("\\.moa\\sessions\\");
									tab.actions.openResource(isSessionReport && project ? fileAddressFor(project.project.coordinatorSessionId, project.project.workspacePath, path) : fileAddressFor(worker.workerId, page.cwd, path));
								}
							}, `${worker.workerId}:${turn.turn}`)),
							page && !page.turns.length && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "pm-axis-empty",
								children: t("noTurns")
							}),
							page?.hasMore && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "pm-axis-more",
								onClick: () => setWindowSize((n) => n + 10),
								children: t("loadEarlier")
							})
						]
					})
				]
			});
		}
		// src/client/panels.tsx
		const WORKERS = "project-mode-workers";
		function registerProjectPanels(ctx, client, open) {
			const shared = () => ({
				client,
				open,
				timeline: ctx.remote.projectMode.timeline.bind(ctx.remote.projectMode)
			});
			ctx.effect(() => ctx.sidebarRightTabs.register({
				id: WORKERS,
				kind: WORKERS,
				keepMounted: true,
				title: () => ctx.locale.bind("project-mode")("workers")
			}));
			ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({
				name: "sidebar.right.pane.tab",
				key: WORKERS,
				locale: "project-mode",
				inject: shared
			}, WorkersPanel));
			ctx.slots.inject("conversation.session.header.views.actions", () => ctx.slots.register({
				name: "conversation.session.header.views.actions",
				id: "project-mode.open-panels",
				locale: "project-mode"
			}, function OpenPanels({ onDismiss, t }) {
				const sessionId = useSelected(ctx.sidebarRight.mounted.subscribe, ctx.sidebarRight.mounted.getSnapshot);
				const project = useSelected(client.store.subscribe, () => sessionId ? projectForSession(client, sessionId) : void 0);
				if (!sessionId || project?.project.mode !== "enabled") return null;
				return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
					onSelect: () => {
						onDismiss();
						ctx.sidebarRight.openTabIn(sessionId, WORKERS);
					},
					children: t("workers")
				});
			}));
		}
		// src/client/tail.ts
		function incoming(event) {
			if (event.type !== "user/message" || event.surfaceOp !== "append") return;
			const source = event.data.source;
			if (source.kind === "moa-message" || source.kind === "project-mode-result" || source.kind === "project-mode-assignment") return {
				source: event.data.source,
				content: event.data.content
			};
		}
		/** Human inputs split transcript placement without changing the native turn. */
		const humanBoundaryDefinition = {
			kind: "project-mode-human-boundary",
			match: (event) => event.type === "turn/start" || event.type === "user/message" && event.data.source.kind === "user" && event.surfaceOp === "append" ? {
				id: String(event.seq),
				role: "start"
			} : null,
			start: (_context, match) => ({ seq: match.event.seq }),
			update: (context) => context.state,
			publication: () => "none"
		};
		/**
		* A native step owns its own tail seat. Later steps never move an earlier seat
		* across a human message. Empty seats are hidden by native Chat layout.
		*/
		const workerTailDefinition = {
			kind: "project-mode-workers-tail",
			target: "chat",
			match(event) {
				if (event.type === "user/message" && incoming(event)) return {
					id: `${event.data.source.kind === "project-mode-result" ? "result" : "message"}:${event.data.id}`,
					role: "start",
					exclusive: true
				};
				if (event.type !== "assistant/live-chunk" && event.type !== "assistant/message" && event.type !== "tool/call" && event.type !== "tool/result") return null;
				if (!("turn" in event.data) || !("step" in event.data) || typeof event.data.turn !== "number" || typeof event.data.step !== "number") return null;
				return {
					id: `${event.data.turn}:${event.data.step}`,
					role: "start"
				};
			},
			start: (_context, match, reader) => ({
				seq: match.event.seq,
				...incoming(match.event) ? { incoming: incoming(match.event) } : {},
				segmentStartSeq: reader.previous(humanBoundaryDefinition.kind)?.state.seq ?? (match.location.kind === "turn" || match.location.kind === "step" ? match.location.turn.start?.seq : void 0) ?? 0
			}),
			update: (context, match) => ({
				...context.state,
				seq: Math.max(context.state.seq, match.event.seq)
			}),
			publication: (match) => match.event.type === "assistant/live-chunk" ? "animation-frame" : "immediate",
			buildViewNode(context) {
				const location = [context.start, ...context.matches].find((match) => match?.location.kind === "step" || context.state?.incoming && match?.location.kind === "turn")?.location;
				if (!context.state || location?.kind !== "step" && !context.state.incoming) {
					const previous = context.current.get("chat");
					return previous ? {
						...previous,
						visibility: "hidden"
					} : null;
				}
				const turn = location?.kind === "step" || location?.kind === "turn" ? location.turn : void 0;
				const source = context.state.incoming?.source;
				const process = turn?.data.get("turn-process");
				const openingInput = Boolean(source && (source.kind === "project-mode-assignment" || source.kind === "moa-message" && typeof source.senderId === "string" && source.senderId !== "" && source.senderId === source.rootId) && location?.kind === "step" && location.step.step === 1 && turn?.start && (!process || process.controlAnchorSeq === turn.start.seq || context.state.seq + .2 < process.controlAnchorSeq));
				return {
					key: context.key,
					id: context.id,
					kind: "project-mode-workers-tail",
					target: "chat",
					anchorSeq: context.state.seq + .2,
					location: turn ? {
						kind: "turn",
						turn
					} : context.start?.location ?? { kind: "unresolved" },
					visibility: "visible",
					groupTree: context.state.incoming ? openingInput ? "input" : "process" : "turn",
					data: {
						turn: turn?.turn ?? 0,
						step: location?.kind === "step" ? location.step.step : 0,
						segmentStartSeq: context.state.segmentStartSeq,
						...context.state.incoming ? { incoming: context.state.incoming } : {},
						...openingInput ? { openingInput: true } : {}
					}
				};
			}
		};
		/** Pick exactly one native seat at the bottom of each human transcript segment. */
		function segmentTail(snapshot, node) {
			if (node.visibility !== "visible" || node.data.turn === 0) return null;
			const { turn, segmentStartSeq } = node.data;
			return snapshot.nodes.values().filter((candidate) => candidate.kind === "project-mode-workers-tail" && candidate.visibility === "visible" && candidate.data.turn === turn && candidate.data.segmentStartSeq === segmentStartSeq).reduce((latest, candidate) => !latest || candidate.anchorSeq > latest.anchorSeq ? candidate : latest, void 0)?.key === node.key ? {
				turn,
				segmentStartSeq,
				closed: snapshot.timeline.turns.get(turn)?.end !== void 0
			} : null;
		}
		/**
		* An unknown history prefix is never a wildcard segment. Load the canonical
		* boundary and every intervening native event before deciding placement: an
		* unloaded passive human message may separate the seat from an older worker.
		*/
		function segmentHistoryTarget(snapshot, node, memberships) {
			if (node.data.segmentStartSeq !== 0 || !segmentTail(snapshot, node)) return void 0;
			const boundaries = memberships.flatMap((membership) => membership.coordinatorTurn === node.data.turn && membership.segmentStartSeq !== void 0 && membership.segmentStartSeq > 0 && membership.participationSeq !== void 0 && membership.participationSeq <= node.anchorSeq ? [membership.segmentStartSeq] : []);
			return boundaries.length ? Math.min(...boundaries) : void 0;
		}
		// src/client/branch.tsx
		const branchStyles = `
.pm-project-branch{display:contents}
.pm-project-branch [data-row-key]>span:first-child{width:16px!important}
.pm-worker-branch>[role=treeitem]>span:first-child{width:16px!important}
.pm-project-branch [data-row-key]>span:nth-child(2):has(>[data-slot="sidebar.session.row.leading"]:empty){display:none}
.pm-project-branch:has([data-row-key]>span:nth-child(2)>[data-slot="sidebar.session.row.leading"]:empty)>.pm-worker-branch>[role=treeitem]>span:first-child{display:none!important}
.pm-branch-toggle{display:flex;align-items:center;justify-content:center;width:12px;height:20px;padding:0;border:0;background:none;color:inherit;cursor:pointer;flex:none}
.pm-branch-toggle:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px;border-radius:3px}
.pm-worker-branch{display:flex;flex-direction:column;gap:2px;margin-top:2px}
.pm-worker-branch>[role=treeitem]>span:nth-child(2){width:auto!important;min-width:16px}
.pm-worker-branch .pm-worker-icon{width:16px;height:16px;display:block;flex:none}
.pm-worker-identity{display:inline-flex;align-items:center;gap:4px;height:16px;flex:none}
.pm-worker-identity .pm-worker-running{flex:none;display:block}
`;
		function savedExpansion(id) {
			try {
				const own = localStorage.getItem(`project-mode.branch:${id}`);
				if (own !== null) return own === "true";
				const legacy = JSON.parse(localStorage.getItem("project-mode.expansion") ?? "{}")[id];
				return typeof legacy === "boolean" ? legacy : true;
			} catch {
				return true;
			}
		}
		/** Add only the disclosure and children; DSH renders every row and the browser. */
		function ProjectBranch(p) {
			useStylesheet("moa-branch", branchStyles);
			const archived = p.useWorkspaces((state) => state.archivedSessionIds);
			const workers = useSelected(p.client.store.subscribe, () => (p.client.store.project(p.sessionId)?.workers ?? []).filter((w) => isVisibleWorker(w) && !archived.includes(w.workerId)).map(({ workerId, parentSessionId, name, phase }) => ({
				workerId,
				parentSessionId,
				name,
				phase
			})));
			const [expanded, setExpanded] = react.useState(() => savedExpansion(p.sessionId));
			const selectedChild = workers.find((w) => w.workerId === p.currentSessionId)?.workerId;
			react.useEffect(() => {
				if (selectedChild) setExpanded(true);
			}, [selectedChild]);
			const groupId = react.useId();
			if (archived.includes(p.sessionId) || !workers.length) return p.renderRow();
			const toggle = () => {
				const next = !expanded;
				setExpanded(next);
				try {
					localStorage.setItem(`project-mode.branch:${p.sessionId}`, String(next));
				} catch {}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "pm-project-branch",
				children: [p.renderRow(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "pm-branch-toggle",
					"aria-label": p.t(expanded ? "collapse" : "expand", { name: p.t("workers") }),
					"aria-expanded": expanded,
					"aria-controls": groupId,
					onClick: (event) => {
						event.stopPropagation();
						toggle();
					},
					onDoubleClick: (event) => event.stopPropagation(),
					onKeyDown: (event) => event.stopPropagation(),
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
						width: "10",
						height: "10",
						viewBox: "0 0 10 10",
						"aria-hidden": "true",
						focusable: "false",
						style: { transform: expanded ? "rotate(90deg)" : void 0 },
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "m3.5 2 3 3-3 3",
							fill: "none",
							stroke: "currentColor",
							strokeWidth: "1.4",
							strokeLinecap: "round",
							strokeLinejoin: "round"
						})
					})
				})), expanded && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "pm-worker-branch",
					role: "group",
					id: groupId,
					"aria-label": p.t("workers"),
					children: workers.map((w) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react.Fragment, { children: p.renderChild({
						sessionId: w.workerId,
						title: w.name,
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "pm-worker-identity",
							children: [(w.phase === "working" || w.phase === "starting" || w.phase === "stopping") && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, {
								state: "ongoing",
								size: 14,
								className: "pm-worker-running"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkerIcon, { workerId: w.workerId })]
						}),
						trailing: p.t(w.phase),
						selected: p.currentSessionId === w.workerId,
						onOpen: () => p.open({
							parentSessionId: w.parentSessionId ?? p.sessionId,
							childSessionId: w.workerId,
							mode: "continuable"
						})
					}) }, w.workerId))
				})]
			});
		}
		/** Capture immutable routing facts; a selector never reads an external store. */
		function bindProjectBranches(ctx, client, open) {
			let key;
			let remove = () => {};
			const reconcile = () => {
				const ids = client.store.projects().filter((p) => p.workers.some((w) => isVisibleWorker(w))).map((p) => p.project.coordinatorSessionId).sort();
				const next = JSON.stringify(ids);
				if (key === next) return;
				key = next;
				remove();
				const eligible = new Set(ids);
				remove = ctx.slots.register({
					name: "sidebar.workspaces.session.branch",
					priority: -10,
					locale: "project-mode",
					select: (owner) => eligible.has(owner.sessionId) ? { coordinator: true } : null,
					inject: () => ({
						client,
						open
					})
				}, (props) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProjectBranch, { ...props }));
			};
			reconcile();
			const stop = client.store.subscribe(reconcile);
			return () => {
				stop();
				remove();
			};
		}
		// src/client/locales.ts
		const en = {
			guideEnable: "Select MoA+ to try a task with multiple assistants.",
			guideClose: "Close the MoA+ guide",
			guideExample: "Try a sample task, or write something of your own.",
			guideSend: "Make the request your own, then send it when ready.",
			guideWorkers: "Open a worker card above to see how that part is going.",
			guideResult: "Your result is ready.",
			guideResultOneWorker: "Your result is ready. One worker contributed.",
			guideResultWorkers: "Your result is ready. {count} workers contributed.",
			guideFill: "Fill in sample",
			guideSkip: "Skip",
			guideDone: "Got it",
			guideMenu: "MoA+ first-run guide",
			guideExamplePrompt: "Our notes exporter supports both default order and title sorting. Work on two things in parallel: write a three-line user update and list three acceptance checks. Combine them into a short release card.",
			timeline: "Work timeline",
			noWorkers: "No workers yet",
			selectWorker: "Select a worker to view its work.",
			openConversation: "Open conversation ↗",
			stopWorker: "Stop {name}",
			stopAction: "Stop",
			stopAll: "Stop all",
			stopFailed: "Could not stop {name}.",
			stoppingAction: "Stopping…",
			teamSummaryRunning: "{running} running · {total} total",
			teamSummaryIdle: "{total} workers",
			toggleHint: "Enable MoA+ multi-agent mode (upgrade any idle conversation)",
			toggleEnabledHint: "MoA+ multi-agent mode enabled (locks after first turn)",
			loadingTimeline: "Loading timeline…",
			timelineTurn: "Turn {turn}",
			timelineInputs: "Input",
			timelineOutputs: "Output",
			timelineArtifacts: "Artifacts",
			emptyInput: "No new input in this turn",
			backgroundResult: "A background tool returned a result.",
			workerResult: "A child worker reported back.",
			collapseText: "Collapse full text",
			fromCoordinator: "Coordinator",
			fromAgent: "Agent",
			fromUser: "User",
			messageFrom: "From {name}",
			messageContent: "Message content",
			updateSending: "Sending update…",
			updateSent: "Update sent",
			updateInterrupted: "Update interrupted",
			updateFailed: "Update failed",
			agentMessage: "Message",
			agentReport: "Report",
			agentAssignment: "Assignment",
			agentRequest: "Request",
			agentReply: "Reply",
			agentReasoning: "Thinking",
			truncatedContent: "… {count} characters",
			awaitingReply: "Awaiting a reply…",
			emptyReply: "No AI reply in this turn",
			noArtifacts: "No recorded artifacts",
			noTurns: "No work recorded yet",
			loadEarlier: "Load earlier turns",
			copy: "Copy",
			copied: "Copied",
			footnotes: "Footnotes",
			project: "MoA+",
			loading: "Loading MoA+…",
			parent: "Back",
			readonlyDeleted: "This worker was deleted. Its conversation history is retained.",
			readonlyDisabled: "MoA+ is disabled. This worker is read-only.",
			"blocked.agent-running": "Wait for the current turn to finish.",
			"blocked.session-mode-locked": "This conversation keeps MoA+ mode after starting.",
			"blocked.workers-active": "Workers are still active.",
			"blocked.results-pending": "Worker results are awaiting review.",
			"blocked.worker-session": "Workers belong to their coordinator.",
			"blocked.runtime-unavailable": "MoA+ runtime is unavailable.",
			error: "Could not complete the action: {message}",
			working: "Working",
			starting: "Starting",
			"waiting-user": "Waiting",
			stopping: "Stopping",
			idle: "Idle",
			failed: "Failed",
			stopped: "Stopped",
			disconnected: "Disconnected",
			completed: "Completed",
			continued: "Continued",
			deleted: "Deleted",
			queued: "Queued: {count}",
			openWorker: "Open worker: {name}",
			workers: "Workers",
			expand: "Expand {name}",
			collapse: "Collapse {name}",
			retry: "Retry",
			"role.Reader": "Reader",
			"role.Editor": "Editor",
			"role.Investigator": "Investigator",
			"role.Executor": "Executor",
			"role.Critic": "Critic",
			"role.Researcher": "Researcher",
			"role.Explorer": "Investigator",
			"role.Planner": "Critic",
			"role.Deep Research": "Researcher",
			"role.General-purpose": "Executor",
			"workspace.isolated": "Isolated worktree",
			"workspace.shared": "Shared workspace",
			"effort.low": "Low effort",
			"effort.medium": "Medium effort",
			"effort.high": "High effort"
		};
		const zh = {
			guideEnable: "点 MoA+，试试让多个助手分工。",
			guideClose: "关闭 MoA+ 引导",
			guideExample: "试一条示例，也可以写自己的任务。",
			guideSend: "这条需求可以改，准备好后点发送。",
			guideWorkers: "点开上方的子助手卡片，就能看各自的进展。",
			guideResult: "结果已就绪。",
			guideResultOneWorker: "结果已就绪，1 位子助手参与。",
			guideResultWorkers: "结果已就绪，{count} 位子助手参与。",
			guideFill: "填入示例",
			guideSkip: "跳过",
			guideDone: "知道了",
			guideMenu: "MoA+ 使用引导",
			guideExamplePrompt: "笔记导出工具支持默认顺序和标题排序。请并行准备两项内容：写三行用户更新说明，列三条验收检查。最后合成一份简短的发布卡片。",
			timeline: "工作轴",
			noWorkers: "还没有子智能体",
			selectWorker: "选择一个子智能体查看工作记录。",
			openConversation: "打开对话 ↗",
			stopWorker: "中止 {name}",
			stopAction: "中止",
			stopAll: "全部中止",
			stopFailed: "未能中止「{name}」。",
			stoppingAction: "正在中止…",
			teamSummaryRunning: "{running} 运行中 · 共 {total} 个",
			teamSummaryIdle: "共 {total} 个子智能体",
			toggleHint: "开启 MoA+ 多智能体模式（空闲时可随时升级当前会话）",
			toggleEnabledHint: "MoA+ 多智能体模式已开启（发送消息后锁定）",
			loadingTimeline: "正在加载工作轴…",
			timelineTurn: "第 {turn} 轮",
			timelineInputs: "输入",
			timelineOutputs: "输出",
			timelineArtifacts: "产物",
			emptyInput: "本轮无新输入",
			backgroundResult: "后台工具已返回结果。",
			workerResult: "下级助手已发回汇报。",
			collapseText: "收起全文",
			fromCoordinator: "主协调器",
			fromAgent: "子智能体",
			fromUser: "用户",
			messageFrom: "来自 {name}",
			messageContent: "消息内容",
			updateSending: "正在同步进展…",
			updateSent: "已同步进展",
			updateInterrupted: "同步已中断",
			updateFailed: "进展同步失败",
			agentMessage: "消息",
			agentReport: "汇报",
			agentAssignment: "任务",
			agentRequest: "请求",
			agentReply: "回复",
			agentReasoning: "思考过程",
			truncatedContent: "… {count} 字符",
			awaitingReply: "等待回复…",
			emptyReply: "本轮没有 AI 回复",
			noArtifacts: "未记录产物",
			noTurns: "还没有工作记录",
			loadEarlier: "加载更早轮次",
			copy: "复制",
			copied: "已复制",
			footnotes: "脚注",
			project: "MoA+",
			loading: "正在加载 MoA+…",
			parent: "返回主会话",
			readonlyDeleted: "此子智能体已删除，对话历史仍然保留。",
			readonlyDisabled: "MoA+ 已关闭，此子智能体仅可查看历史。",
			"blocked.agent-running": "请等待当前轮次结束。",
			"blocked.session-mode-locked": "该会话已启动，将保持 MoA+ 模式。",
			"blocked.workers-active": "仍有子智能体正在运行。",
			"blocked.results-pending": "子智能体结果尚待处理。",
			"blocked.worker-session": "子智能体由主协调器管理。",
			"blocked.runtime-unavailable": "MoA+ 运行环境暂不可用。",
			error: "操作失败：{message}",
			working: "处理中",
			starting: "启动中",
			"waiting-user": "等待中",
			stopping: "中止中",
			idle: "空闲",
			failed: "失败",
			stopped: "已中止",
			disconnected: "连接不可用",
			completed: "已完成",
			continued: "已续接",
			deleted: "已删除",
			queued: "排队：{count}",
			openWorker: "打开子智能体：{name}",
			workers: "子智能体",
			expand: "展开 {name}",
			collapse: "折叠 {name}",
			retry: "重试",
			"role.Reader": "本地只读",
			"role.Editor": "文件编辑",
			"role.Investigator": "调查",
			"role.Executor": "执行",
			"role.Critic": "审阅",
			"role.Researcher": "检索",
			"role.Explorer": "调查",
			"role.Planner": "审阅",
			"role.Deep Research": "检索",
			"role.General-purpose": "执行",
			"workspace.isolated": "隔离 worktree",
			"workspace.shared": "共享工作区",
			"effort.low": "低推理",
			"effort.medium": "中推理",
			"effort.high": "高推理"
		};
		// src/client/agent-message.tsx
		/** Remove only the transport wrapper we authored; the delivered message stays unchanged. */
		function messageBody(message) {
			const source = message.source;
			const first = message.content[0];
			if (first?.type !== "text") return message.content;
			if (source.kind === "moa-message") {
				const prefix = `${typeof source.requestId === "string" ? `Request ID: ${source.requestId}\n` : ""}${typeof source.replyTo === "string" ? `Reply to: ${source.replyTo}\n` : ""}From: ${source.senderId}\n`;
				if (first.text.startsWith(prefix)) return [{
					...first,
					text: first.text.slice(prefix.length)
				}, ...message.content.slice(1)];
			}
			if (source.kind === "project-mode-result" && typeof source.completionId === "string") {
				const header = /^Worker (.+) \(([^)\n]+)\), turn (\d+), outcome (?:completed|aborted|error|max-tokens|refusal)\.(.*)$/s.exec(first.text);
				if (!header || header[2] !== source.workerId || Number(header[3]) !== source.workerTurn || source.senderName !== void 0 && header[1] !== source.senderName) return message.content;
				const suffix = header[4];
				const empty = "No final assistant message in this turn.";
				if (suffix === "\n" || suffix === ` ${empty}\n`) return message.content.slice(1);
				const legacy = ` Completion ${source.completionId}. `;
				if (suffix.startsWith(legacy)) {
					const receipt = suffix.slice(legacy.length);
					if (receipt === empty || /^Final assistant \S+ at seq \d+:$/.test(receipt)) return message.content.slice(1);
				}
			}
			return message.content;
		}
		function Reasoning({ text, labels, t }) {
			const [expanded, setExpanded] = react.useState(false);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				className: "pm-agent-reasoning",
				onToggle: (event) => setExpanded(event.currentTarget.open),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: t("agentReasoning") }), expanded && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MarkdownText, {
					text,
					labels,
					variant: "compact"
				})]
			});
		}
		/** Internal correspondence belongs to the native process, not a user bubble. */
		function AgentMessage({ message, client, t, settled = false, opening = false }) {
			useStylesheet("moa-core", styles);
			const [expanded, setExpanded] = react.useState(opening);
			const disclosure = react.useRef(null);
			const previewId = react.useId();
			react.useEffect(() => {
				if (!opening) return;
				if (disclosure.current) disclosure.current.open = true;
				setExpanded(true);
			}, [opening]);
			react.useEffect(() => {
				if (!settled || opening) return;
				if (disclosure.current) disclosure.current.open = false;
				setExpanded(false);
			}, [settled, opening]);
			const compact = settled && !opening;
			const source = message.source;
			const id = [
				source.senderSessionId,
				source.senderId,
				source.workerId,
				source.coordinatorSessionId
			].find((value) => typeof value === "string" && value !== "");
			const name = useSelected(client.store.subscribe, () => {
				if (id && (id === source.rootId || client.store.project(id))) return t("fromCoordinator");
				if (typeof source.senderName === "string" && source.senderName) return source.senderName;
				for (const project of client.store.projects()) {
					const worker = project.workers.find((worker) => worker.workerId === id);
					if (worker) return worker.name;
				}
				return source.kind === "project-mode-assignment" ? t("fromCoordinator") : t("fromAgent");
			});
			const labels = react.useMemo(() => ({
				code: {
					copyLabel: t("copy"),
					copiedLabel: t("copied")
				},
				footnotes: t("footnotes")
			}), [t]);
			const content = react.useMemo(() => messageBody(message), [message]);
			const visibleText = content.filter((block) => block.type === "text").map((block) => block.text).join("\n\n");
			const preview = react.useMemo(() => (0, _deepseek_ai_dsh_client_ui_primitives.extractMarkdownPlainText)(visibleText).replace(/\s+/g, " ").trim().slice(0, 240), [visibleText]);
			const sender = t("messageFrom", { name });
			const kind = source.kind === "project-mode-result" ? "agentReport" : source.kind === "project-mode-assignment" ? "agentAssignment" : typeof source.replyTo === "string" ? "agentReply" : typeof source.requestId === "string" ? "agentRequest" : "agentMessage";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				ref: disclosure,
				className: "pm-agent-message",
				"data-moa-message": true,
				"data-settled": compact || void 0,
				"data-opening-input": opening || void 0,
				open: expanded,
				onToggle: (event) => setExpanded(event.currentTarget.open),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", {
					"aria-label": t(expanded ? "collapse" : "expand", { name: `${sender} · ${t(kind)}` }),
					"aria-describedby": expanded || compact ? void 0 : previewId,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "pm-agent-heading",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkerIcon, { workerId: id ?? name }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "pm-agent-sender",
								children: sender
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "pm-agent-kind",
								children: t(kind)
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
								className: "pm-agent-chevron",
								viewBox: "0 0 16 16",
								"aria-hidden": "true",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "m6 4 4 4-4 4" })
							})
						]
					}), !expanded && !compact && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "pm-agent-preview",
						id: previewId,
						children: preview || (content.length ? t("messageContent") : t("emptyReply"))
					})]
				}), expanded && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "pm-agent-body",
					children: content.length ? content.map((block, index) => block.type === "text" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MarkdownText, {
						text: block.text,
						labels,
						variant: "compact"
					}, index) : block.type === "reasoning" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Reasoning, {
						text: block.text,
						labels,
						t
					}, index) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.JsonBlock, {
						label: t("messageContent"),
						payload: block,
						truncatedLabel: (count) => t("truncatedContent", { count })
					}, index)) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "pm-agent-empty",
						children: t("emptyReply")
					})
				})]
			});
		}
		// src/client/user-update.tsx
		function publishedText(event) {
			if (event.type !== "tool/result" || event.surfaceOp !== "append" || event.data.message.isError) return;
			const meta = event.data.meta;
			if (!meta || typeof meta !== "object" || Array.isArray(meta)) return;
			if (typeof meta.moaUserMessage === "string") return meta.moaUserMessage;
		}
		/** A published update sits outside collapsed tool steps and inside its native Turn's process. */
		const userUpdateDefinition = {
			kind: "project-mode-user-update",
			target: "chat",
			match(event) {
				if (event.type !== "tool/result" || !publishedText(event)) return null;
				const { turn, step, message } = event.data;
				return {
					id: JSON.stringify([
						turn,
						step,
						message.toolCallId
					]),
					role: "start"
				};
			},
			start: (_context, match) => publishedText(match.event),
			update: (context) => context.state,
			publication: () => "immediate",
			buildViewNode(context) {
				if (!context.start || !context.state) return null;
				return {
					kind: "project-mode-user-update",
					target: "chat",
					id: context.id,
					key: context.key,
					anchorSeq: context.start.event.seq,
					location: context.start.location,
					visibility: "visible",
					groupTree: "process",
					data: { text: context.state }
				};
			}
		};
		function UserUpdate({ node }) {
			useStylesheet("moa-core", styles);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "pm-user-update",
				children: node.data.text
			});
		}
		/** The native step keeps an inspectable receipt, including failures before publication. */
		function UserUpdateReceipt(props) {
			useStylesheet("moa-core", styles);
			let label = props.t("updateSending");
			if (props.phase === "result") label = props.block.isError ? props.t(props.block.error?.code === "interrupted" ? "updateInterrupted" : "updateFailed") : props.t("updateSent");
			return props.inspect ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: "pm-update-receipt",
				onClick: props.inspect,
				children: label
			}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: "pm-update-receipt",
				children: label
			});
		}
		// src/shared/tool-names.ts
		/** Current model-facing MoA names. Stored native history keeps its original names. */
		const moaToolNames = {
			dispatch: "moa_dispatch",
			branch: "moa_branch",
			message: "moa_message",
			sendUserMessage: "moa_send_user_message",
			observe: "moa_observe",
			stop: "moa_stop"
		};
		// src/client/first-run-guide.tsx
		const progressKey = "project-mode.first-run-guide";
		const finished = "finished";
		function canStartGuide(session) {
			return session.openState === "open" && session.blank && !session.running && !session.subagent;
		}
		function firstCompletedTaskTurn(chat) {
			let firstInput = Infinity;
			for (const node of chat.nodes.values()) {
				if (node.kind !== "user") continue;
				const { source, seq } = node.data;
				if (source && typeof source === "object" && "kind" in source && source.kind === "user") firstInput = Math.min(firstInput, seq);
			}
			for (const turn of chat.timeline.turnOrder) {
				const end = chat.timeline.turns.get(turn)?.end;
				if (end?.data.reason.kind === "completed" && end.seq > firstInput) return turn;
			}
		}
		function TypedLine({ text }) {
			const characters = react.useMemo(() => Array.from(text), [text]);
			const [count, setCount] = react.useState(0);
			react.useEffect(() => {
				if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
					setCount(characters.length);
					return;
				}
				let cursor = 0;
				const timer = window.setInterval(() => {
					cursor += 1;
					setCount(cursor);
					if (cursor >= characters.length) window.clearInterval(timer);
				}, 22);
				return () => window.clearInterval(timer);
			}, [characters]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "pm-guide-line",
				role: "status",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "pm-guide-readable",
						children: text
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "pm-guide-measure",
						"aria-hidden": "true",
						children: text
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "pm-guide-typed",
						"aria-hidden": "true",
						children: [characters.slice(0, count).join(""), count < characters.length && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "pm-guide-caret" })]
					})
				]
			});
		}
		const copy = {
			example: "guideExample",
			send: "guideSend",
			workers: "guideWorkers",
			result: "guideResult"
		};
		function registerFirstRunGuide(ctx, client) {
			let progress = null;
			try {
				if (localStorage.getItem(progressKey) !== null) progress = finished;
			} catch {}
			let result;
			const listeners = /* @__PURE__ */ new Set();
			const subscribe = (listener) => {
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
				};
			};
			const notify = () => {
				for (const listener of listeners) listener();
			};
			const clearResult = (sessionId) => {
				if (result?.sessionId !== sessionId) return;
				result = void 0;
				notify();
			};
			const rememberSeen = () => {
				try {
					localStorage.setItem(progressKey, finished);
				} catch {}
			};
			const setProgress = (next) => {
				progress = next;
				if (next !== null) rememberSeen();
				notify();
			};
			const dismiss = () => {
				result = void 0;
				setProgress(finished);
			};
			ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
				name: "conversation.input.dock",
				id: "project-mode.first-run-guide",
				locale: "project-mode"
			}, function FirstRunBubble({ sessionId, session, input, useChat, t }) {
				const current = useSelected(subscribe, () => progress);
				const workerCount = useSelected(subscribe, () => result?.sessionId === sessionId ? result.workerCount : void 0);
				const mode = useSelected(client.subscribeModes, () => client.mode(sessionId).value);
				const workers = useSelected(client.store.subscribe, () => current === sessionId && client.store.project(sessionId)?.workers.some((worker) => worker.lifecycle === "active"));
				const candidate = canStartGuide(session) && mode?.canToggle;
				const completedTurn = useChat((chat) => current === sessionId && mode?.enabled ? firstCompletedTaskTurn(chat) : void 0);
				react.useEffect(() => {
					if (candidate && mode?.enabled && progress === null) setProgress(sessionId);
					if (candidate && !mode?.enabled && progress === sessionId) setProgress(null);
				}, [
					candidate,
					current,
					mode?.enabled,
					sessionId
				]);
				react.useEffect(() => {
					if (progress !== sessionId || completedTurn === void 0) return;
					const project = client.store.project(sessionId);
					const participants = new Set(project?.turnMemberships.filter((member) => member.coordinatorTurn === completedTurn).map((member) => member.workerId));
					result = {
						sessionId,
						workerCount: project?.workers.filter((worker) => participants.has(worker.workerId) && isVisibleWorker(worker)).length ?? 0
					};
					setProgress(finished);
				}, [sessionId, completedTurn]);
				react.useEffect(() => () => clearResult(sessionId), [sessionId]);
				react.useEffect(() => {
					if (session.running) clearResult(sessionId);
				}, [sessionId, session.running]);
				let stage;
				const empty = input.draft === "" && input.attachmentIds.length === 0 && input.phase === "plain";
				if (workerCount !== void 0 && !session.running) stage = "result";
				else if (current === sessionId && session.running && workers) stage = "workers";
				else if (candidate && mode?.enabled && (current === null || current === sessionId)) stage = empty ? "example" : "send";
				if (!stage) return null;
				let message = t(copy[stage]);
				if (stage === "result" && workerCount !== void 0) {
					if (workerCount === 1) message = t("guideResultOneWorker");
					if (workerCount > 1) message = t("guideResultWorkers", { count: workerCount });
				}
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "pm-first-guide",
					"data-guide-stage": stage,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TypedLine, { text: message }, message), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "pm-guide-actions",
						children: [stage === "example" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							type: "button",
							size: "sm",
							variant: "outline",
							onClick: () => {
								const binding = ctx.sessions.binding(sessionId);
								if (binding) ctx.conversation.input.requestDraftInitialization(binding, {
									prompt: t("guideExamplePrompt"),
									whenDraftExists: "keep"
								});
							},
							children: t("guideFill")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							type: "button",
							size: "sm",
							onClick: dismiss,
							children: t(stage === "result" ? "guideDone" : "guideSkip")
						})]
					})]
				}, stage);
			}));
			ctx.inject(["sidebarRight"], (scope) => {
				scope.slots.inject("sidebar.panellist.actions", () => scope.slots.register({
					name: "sidebar.panellist.actions",
					id: "project-mode.reopen-first-run-guide",
					locale: "project-mode"
				}, function ReopenGuide({ onDismiss, t }) {
					const id = useSelected(scope.sidebarRight.mounted.subscribe, scope.sidebarRight.mounted.getSnapshot);
					const session = id ? scope.sessions.binding(id)?.session : void 0;
					if (!useSelected((listener) => session?.subscribe(listener) ?? (() => {}), () => {
						const state = session?.getSnapshot();
						return !!state?.blank && !state.running && !state.subagent;
					})) return null;
					return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.MenuItemButton, {
						onSelect: () => {
							result = void 0;
							setProgress(null);
							onDismiss();
						},
						children: t("guideMenu")
					});
				}));
			});
			return function GuidedProjectToggle(p) {
				const { sessionId, useSession, useInput, t } = p;
				const blank = useSession(canStartGuide);
				const running = useSession((session) => session.running);
				const empty = useInput((input) => input.draft === "" && input.attachmentIds.length === 0 && input.phase === "plain");
				const mode = useSelected(client.subscribeModes, () => client.mode(sessionId));
				const open = useSelected(subscribe, () => progress) === null && blank && empty && !mode.busy && mode.value?.canToggle === true && !mode.value.enabled;
				const anchorRef = react.useRef(null);
				const panelRef = react.useRef(null);
				const descriptionId = react.useId();
				const position = (0, _deepseek_ai_dsh_client_ui_primitives.useAnchoredPosition)({
					open,
					anchorRef,
					panelRef,
					side: "top",
					gap: 8,
					margin: 12
				});
				const visible = open && position !== null;
				react.useEffect(() => {
					if (visible) rememberSeen();
				}, [visible]);
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProjectToggle, {
					...p,
					running,
					buttonRef: anchorRef,
					guideDescriptionId: open ? descriptionId : void 0
				}), open && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					ref: panelRef,
					className: "pm-first-guide pm-guide-by-toggle",
					"data-guide-stage": "enable",
					style: position ?? { visibility: "hidden" },
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						id: descriptionId,
						className: "pm-guide-description",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TypedLine, { text: t("guideEnable") })
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						type: "button",
						size: "sm",
						"aria-label": t("guideClose"),
						onClick: dismiss,
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCloseOutlineRegular, { "aria-hidden": "true" })
					})]
				}), document.body)] });
			};
		}
		// src/client/index.tsx
		const inject = [
			"remote",
			"sessions",
			"workspaces",
			"uiWorkspace",
			"uiConversation",
			"conversation",
			"slots",
			"locale"
		];
		async function apply(ctx) {
			await ctx.remote.$mount(TYPERT_REMOTE);
			await ctx.inject(["remote.projectMode"], applyProjectClient);
		}
		function applyProjectClient(ctx) {
			const client = new ProjectClient(ctx.remote.projectMode);
			const open = (target) => ctx.uiWorkspace.openSession(target);
			ctx.effect(() => () => client.dispose());
			ctx.inject(["sidebarRight", "sidebarRightTabs"], (scope) => registerProjectPanels(scope, client, open));
			ctx.effect(() => bindWorkerParents(client, ctx.sessions));
			ctx.inject(["inputTriggers"], (scope) => {
				scope.effect(() => bindOrchestrationInput(client, scope.inputTriggers));
			});
			const historyLoads = /* @__PURE__ */ new WeakMap();
			let disposed = false;
			ctx.effect(() => () => {
				disposed = true;
			});
			const loadSegmentHistory = (id, target) => {
				if (disposed) return false;
				const session = ctx.sessions.binding(id)?.session;
				if (!session) return false;
				const state = session.getSnapshot();
				if (state.openState !== "open" || state.loadingOlder) return false;
				const pending = historyLoads.get(session) ?? /* @__PURE__ */ new Set();
				if (pending.has(target)) return true;
				historyLoads.set(session, pending);
				pending.add(target);
				try {
					session.loadThrough(target).catch(() => {}).finally(() => pending.delete(target));
				} catch {
					pending.delete(target);
				}
				return true;
			};
			ctx.effect(() => bindCoordinatorInputPolicy(client, ctx.conversation.submission, ctx.sessions.list));
			ctx.effect(() => ctx.locale.register("project-mode", {
				en,
				zh
			}));
			const GuidedProjectToggle = registerFirstRunGuide(ctx, client);
			ctx.effect(() => ctx.uiConversation.events.register(humanBoundaryDefinition));
			ctx.effect(() => ctx.uiConversation.events.register(workerTailDefinition));
			ctx.effect(() => ctx.uiConversation.events.register(userUpdateDefinition));
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
				name: "conversation.chat.node",
				key: "project-mode-user-update"
			}, UserUpdate));
			ctx.slots.inject("tool.call.toolview", () => ctx.slots.register({
				name: "tool.call.toolview",
				key: moaToolNames.sendUserMessage,
				locale: "project-mode"
			}, UserUpdateReceipt));
			const refreshRoots = () => {
				const list = ctx.sessions.list.getSnapshot();
				for (const row of Object.values(list.byId)) if ((row.retainedBy.mainView ?? 0) > 0 && ctx.sessions.subagentAddress(row.id)) client.refreshMode(row.id);
				client.watchRoots(list.ids.filter((id) => list.byId[id]?.origin !== "subagent"));
			};
			ctx.effect(() => {
				refreshRoots();
				return ctx.sessions.list.subscribe(refreshRoots);
			});
			ctx.on("connection/reset", () => client.reconnect());
			client.loadCatalog();
			const shared = () => ({
				client,
				open
			});
			ctx.slots.inject("conversation.input.left", () => ctx.slots.register({
				name: "conversation.input.left",
				id: "project-mode.toggle",
				order: 5,
				locale: "project-mode",
				inject: shared
			}, GuidedProjectToggle));
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
				name: "conversation.chat.node",
				key: "project-mode-workers-tail",
				locale: "project-mode",
				inject: shared
			}, (p) => {
				const memberships = useSelected(client.store.subscribe, () => client.store.project(p.sessionId)?.turnMemberships ?? []);
				const historyTarget = p.useChat((s) => segmentHistoryTarget(s, p.node, memberships));
				const historyReady = p.useSession((s) => s.openState === "open" && !s.loadingOlder);
				const historyAttempt = react.useRef();
				react.useEffect(() => {
					if (typeof historyTarget !== "number") {
						historyAttempt.current = void 0;
						return;
					}
					if (!historyReady || historyAttempt.current?.id === p.sessionId && historyAttempt.current.target === historyTarget) return;
					if (loadSegmentHistory(p.sessionId, historyTarget)) historyAttempt.current = {
						id: p.sessionId,
						target: historyTarget
					};
				}, [
					p.sessionId,
					historyTarget,
					historyReady
				]);
				const closed = p.useChat((s) => s.timeline.turns.get(p.node.data.turn)?.end !== void 0);
				const workerSession = p.useSession((s) => Boolean(s.subagent));
				const settled = p.useChat((s) => {
					const reason = s.timeline.turns.get(p.node.data.turn)?.end?.data.reason.kind;
					return reason === "completed" || reason === "handoff";
				});
				const selected = p.useChat((s) => segmentTail(s, p.node) !== null);
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [workerSession && p.node.data.incoming && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(AgentMessage, {
					...p,
					message: p.node.data.incoming,
					settled,
					opening: p.node.data.openingInput
				}), selected && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(WorkerCapsuleList, {
					...p,
					turn: p.node.data.turn,
					segmentStartSeq: p.node.data.segmentStartSeq,
					closed
				})] });
			}));
			ctx.slots.inject("sidebar.workspaces.session.branch", () => bindProjectBranches(ctx, client, open));
			ctx.slots.inject("conversation.composer", () => {
				let previous, dispose = () => {};
				const reconcile = () => {
					const readonly = client.store.projects().flatMap((p) => p.workers.flatMap((w) => {
						const match = workerReadOnly([p], w.workerId);
						return match ? [{
							id: w.workerId,
							...match
						}] : [];
					}));
					const membership = client.store.projects().map((p) => ({
						parent: p.project.coordinatorSessionId,
						mode: p.project.mode,
						workers: p.workers.map((w) => w.workerId)
					}));
					const key = JSON.stringify([
						readonly,
						membership,
						client.modeVersion
					]);
					if (key === previous) return;
					previous = key;
					dispose();
					dispose = ctx.slots.register({
						name: "conversation.composer",
						priority: -20,
						locale: "project-mode",
						select: (owner) => composerMatch(owner, client),
						inject: shared
					}, (p) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "pm-readonly",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: p.t(p.matched.reason === "deleted" ? "readonlyDeleted" : "readonlyDisabled") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => p.open(p.matched.parent),
							children: p.t("parent")
						})]
					}));
				};
				reconcile();
				const stop = client.store.subscribe(reconcile), stopModes = client.subscribeModes(reconcile);
				return () => {
					stop();
					stopModes();
					dispose();
				};
			});
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
